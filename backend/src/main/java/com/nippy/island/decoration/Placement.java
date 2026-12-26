package com.nippy.island.decoration;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.io.InputStream;
import java.util.Map;
import java.util.Objects;
import java.util.regex.Pattern;

// 坐标系同 Three.js 场景。与前端 decor/placement.js 共用初始位置和占地尺寸。
record Placement(String id, double x, double z, double angle) {

    static final Pattern APPLE = Pattern.compile("apple(?:[0-9]|1[01])");
    static final Map<String, Item> ITEMS = load();
    private static final Item FRUIT = new Item(0, 0, 0, 0.14, 0, 0, null, false, null);
    private static final Item MEMORY = new Item(-2.84, 0.24, 0, 0.34, 0, 0, null, false, null);

    record Item(double x, double z, double angle, double radius, double span, double offset,
                String zone, boolean essential, double[][] clearance) {
    }

    private static Map<String, Item> load() {
        try (InputStream source = Placement.class.getResourceAsStream("/placements.json")) {
            ObjectMapper mapper = new ObjectMapper();
            return Map.copyOf(mapper.readValue(Objects.requireNonNull(source), new TypeReference<Map<String, Item>>() {}));
        } catch (IOException error) {
            throw new ExceptionInInitializerError(error);
        }
    }

    static Item item(String id) {
        Item item = ITEMS.get(id);
        if (item != null) return item;
        return APPLE.matcher(id).matches() ? FRUIT : MEMORY;
    }

    static Placement at(String id, String pose) {
        if (pose != null) {
            String[] parts = pose.split(",");
            return new Placement(id, Double.parseDouble(parts[0]), Double.parseDouble(parts[1]),
                    Math.toRadians(Integer.parseInt(parts[2])));
        }
        // 在枝头的苹果不另占一块草坪。
        if (APPLE.matcher(id).matches()) return null;
        Item origin = item(id);
        return new Placement(id, origin.x(), origin.z(), origin.angle());
    }

    String encode() {
        long degrees = Math.floorMod(Math.round(Math.toDegrees(angle)), 360);
        return x + "," + z + "," + degrees;
    }

    // 短圆物件为一个圆，花圃、篱笆、船身等由线段和两端的半圆表示。
    // 码头的锚点在岸边。小屋为东侧厨房和升级后的玻璃花房预留空间。
    Footprint footprint() {
        Item item = item(id);
        double c = Math.cos(angle), s = Math.sin(angle);
        if ("dock".equals(item.zone())) {
            return new Footprint(id, x, z, x + 2.03 * s, z + 2.03 * c, item.radius());
        }
        double from = item.offset() - item.span(), to = item.offset() + item.span();
        Footprint[] clearance = null;
        if (item.clearance() != null) {
            // 每行是最低等级和局部线段 [x1, z1, x2, z2, 半径]，选址要为所有升级留足空间。
            clearance = new Footprint[item.clearance().length];
            for (int i = 0; i < clearance.length; i++) {
                double[] row = item.clearance()[i];
                clearance[i] = new Footprint(id,
                        x + row[1] * c + row[2] * s, z + row[2] * c - row[1] * s,
                        x + row[3] * c + row[4] * s, z + row[4] * c - row[3] * s, row[5]);
            }
        }
        return new Footprint(id, x + from * c, z - from * s, x + to * c, z - to * s, item.radius(), clearance);
    }

    record Footprint(String id, double ax, double az, double bx, double bz, double radius, Footprint[] clearance) {
        Footprint(String id, double ax, double az, double bx, double bz, double radius) {
            this(id, ax, az, bx, bz, radius, null);
        }

        private boolean near(double x, double z, double squared) {
            double dx = bx - ax, dz = bz - az;
            double dot = (x - ax) * dx + (z - az) * dz;
            double t = dot > 0 ? Math.min(1, dot / (dx * dx + dz * dz)) : 0;
            double sx = x - ax - t * dx, sz = z - az - t * dz;
            return sx * sx + sz * sz < squared;
        }

        private boolean straddles(Footprint other) {
            double dx = bx - ax, dz = bz - az;
            return (dx * (other.az - az) - dz * (other.ax - ax)) *
                    (dx * (other.bz - az) - dz * (other.bx - ax)) < 0;
        }

        boolean overlaps(Footprint other) {
            double gap = radius + other.radius;
            double squared = gap * gap - 1e-8;
            if (near(other.ax, other.az, squared) || near(other.bx, other.bz, squared)
                    || other.near(ax, az, squared) || other.near(bx, bz, squared)
                    || (straddles(other) && other.straddles(this))) return true;
            if (clearance != null) for (Footprint part : clearance) if (part.overlaps(other)) return true;
            if (other.clearance != null) for (Footprint part : other.clearance) if (part.overlaps(this)) return true;
            return false;
        }
    }

}
