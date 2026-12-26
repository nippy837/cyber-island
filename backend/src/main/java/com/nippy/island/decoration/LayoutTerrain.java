package com.nippy.island.decoration;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nippy.island.decoration.Placement.Footprint;
import com.nippy.island.decoration.Placement.Item;

import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;

// 主岛与卫星岛共用世界坐标。布置只读开放海域和固定占地，未来规划区无需写入玩家存档。
final class LayoutTerrain {
    private record Regions(Map<String, Island> islands, List<Bridge> bridges, List<Obstacle> obstacles) {}
    private record Bridge(double[] a, double[] b, double width) {}
    private record Obstacle(double x, double z, double angle, double radius, double span) {}
    private record Island(double x, double z, double rx, double rz, double gx, double gz,
                          double offset, double[] arrival, Map<String, double[]> districts) {
        double sand(double px, double pz, double margin) {
            return edge((px - x) / (rx - margin), (pz - z) / (rz - margin));
        }

        double turf(double px, double pz, double margin) {
            return edge((px - x) / (gx - margin), (pz - z - offset) / (gz - margin));
        }

        boolean shallows(double px, double pz) {
            return Math.hypot((px - x) / (rx + MOORING_X), (pz - z) / (rz + MOORING_Z)) <= 1;
        }
    }

    private static final double MOORING_X = 1.55;
    private static final double MOORING_Z = 2.05;
    private static final Regions REGIONS = load();
    private static final Island HOME = REGIONS.islands.get("home");
    private static final List<Footprint> FIXED = obstacles();

    // 按 0.1 单位网格寻找自动安放位置，不依赖某一张岛屿数量固定的地图。
    static final int LEFT = floor(REGIONS.islands.values().stream().mapToDouble(i -> i.x - i.rx - MOORING_X).min().orElseThrow());
    static final int RIGHT = ceil(REGIONS.islands.values().stream().mapToDouble(i -> i.x + i.rx + MOORING_X).max().orElseThrow());
    static final int TOP = floor(REGIONS.islands.values().stream().mapToDouble(i -> i.z - i.rz - MOORING_Z).min().orElseThrow());
    static final int BOTTOM = ceil(REGIONS.islands.values().stream().mapToDouble(i -> i.z + i.rz + MOORING_Z).max().orElseThrow());

    private static int floor(double value) { return (int) Math.floor(value * 10); }
    private static int ceil(double value) { return (int) Math.ceil(value * 10); }

    private LayoutTerrain() {}

    private static Regions load() {
        try (InputStream source = LayoutTerrain.class.getResourceAsStream("/regions.json")) {
            return new ObjectMapper().disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
                    .readValue(Objects.requireNonNull(source), Regions.class);
        } catch (IOException error) {
            throw new ExceptionInInitializerError(error);
        }
    }

    private static List<Footprint> obstacles() {
        List<Footprint> fixed = new ArrayList<>();
        for (Island island : REGIONS.islands.values()) {
            double x = island.arrival[0], z = island.arrival[1];
            fixed.add(new Footprint(null, x, z, x, z, 0.34));
        }
        for (Bridge bridge : REGIONS.bridges) {
            fixed.add(new Footprint(null, bridge.a[0], bridge.a[1], bridge.b[0], bridge.b[1], bridge.width / 2));
        }
        for (Obstacle item : REGIONS.obstacles) {
            double dx = Math.cos(item.angle) * item.span, dz = Math.sin(item.angle) * item.span;
            fixed.add(new Footprint(null, item.x - dx, item.z + dz, item.x + dx, item.z - dz, item.radius));
        }
        return List.copyOf(fixed);
    }

    private static boolean reserved(Footprint shape) {
        for (Footprint fixed : FIXED) {
            if (fixed.overlaps(shape)) return true;
        }
        for (Island island : REGIONS.islands.values()) {
            if (island.districts == null) continue;
            double[] plot = island.districts.get("expansion");
            if (plot != null && Math.max(shape.ax(), shape.bx()) + shape.radius() > plot[0] - plot[2] / 2
                    && Math.min(shape.ax(), shape.bx()) - shape.radius() < plot[0] + plot[2] / 2
                    && Math.max(shape.az(), shape.bz()) + shape.radius() > plot[1] - plot[3] / 2
                    && Math.min(shape.az(), shape.bz()) - shape.radius() < plot[1] + plot[3] / 2) return true;
        }
        return false;
    }

    static boolean accepts(Placement pose, Footprint shape) {
        double x = pose.x(), z = pose.z();
        if ("jetty".equals(pose.id())) {
            double shore = HOME.sand(x, z, 0);
            return shore >= 0.84 && shore <= 0.958 && HOME.turf(x, z, 0) >= 1.055
                    && Math.cos(pose.angle() - Math.atan2(x, z)) >= Math.cos(Math.PI / 5) && !reserved(shape);
        }
        Item item = Placement.item(pose.id());
        boolean bounded = "islet".equals(item.zone()) ? HOME.shallows(x, z)
                : REGIONS.islands.values().stream().anyMatch(island -> island.shallows(x, z));
        return bounded && surface(pose.id(), item, shape.ax(), shape.az())
                && ((shape.ax() == shape.bx() && shape.az() == shape.bz())
                || surface(pose.id(), item, shape.bx(), shape.bz()) && surface(pose.id(), item, x, z))
                && !reserved(shape);
    }

    private static boolean surface(String id, Item item, double x, double z) {
        double radius = item.radius();
        return switch (item.zone()) {
            case "sea" -> REGIONS.islands.values().stream().allMatch(area -> area.sand(x, z, -radius) >= 0.995);
            case "islet" -> ("goalTree".equals(id) ? HOME.turf(x, z, 0) >= 1
                    : HOME.turf(x, z, -radius * 0.58) >= 1 && HOME.sand(x, z, 0) >= 0.95)
                    && REGIONS.islands.values().stream().allMatch(area -> area == HOME || area.sand(x, z, -radius) >= 0.995);
            case "beach" -> REGIONS.islands.values().stream().anyMatch(area -> area.turf(x, z, radius) <= 0.985
                    || (area.turf(x, z, -radius * 0.68) >= 1 && area.sand(x, z, radius * 0.55) <= 0.966));
            case null -> REGIONS.islands.values().stream().anyMatch(area -> area.turf(x, z, radius) <= 0.985);
            default -> REGIONS.islands.get(item.zone()).turf(x, z, radius) <= 0.985;
        };
    }

    // 与前端地形网格相同的海岸起伏。岸线内为沙滩，向内收缩后为草地。
    private static double edge(double x, double z) {
        double t = Math.atan2(z, x);
        double coast = 1 + 0.053 * Math.sin(t * 3 + 0.4)
                + 0.038 * Math.sin(t * 5 - 1) + 0.019 * Math.cos(t * 9);
        return Math.hypot(x, z) / coast;
    }
}
