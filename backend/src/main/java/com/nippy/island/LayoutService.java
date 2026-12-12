package com.nippy.island;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashMap;
import java.util.Map;
import java.util.regex.Pattern;

final class LayoutService {

    // 平面坐标为场景单位，角度按整度存储
    private static final Pattern POSE = Pattern.compile("-?[0-9](?:[.][0-9]{1,2})?,-?[0-9](?:[.][0-9]{1,2})?,[0-9]{1,3}");

    // 摆件的占地半径和预留的初始位置，帆船保持停靠在深水区
    private static final Map<String, Spot> DEFAULTS = Map.of(
            "tent", new Spot(-2.27, 1.12, 0.62),
            "balloons", new Spot(-1.13, 0.71, 0.23),
            "windmill", new Spot(3.72, 0.69, 0.43)
    );

    private record Spot(
            // 东西坐标
            double x,
            // 南北坐标
            double z,
            // 占地半径
            double radius
    ) {
    }

    private LayoutService() {
    }

    static void apply(IslandEntity island, LifeDTO.Type type, String value) {
        //1、撤销只还原上一次布局，不动购买和摆放状态
        LifeState life = island.getLife();
        if (type == LifeDTO.Type.UNDO_LAYOUT) {
            require(life.getPreviousLayout() != null, "还没有可以撤销的调整");
            life.setLayout(life.getPreviousLayout());
            life.setPreviousLayout(null);
            return;
        }

        //2、验证物品归属、边界和旋转角度
        String[] input = value.split(":", 2);
        String id = input[0];
        require(input.length == 2 && DEFAULTS.containsKey(id) && island.getPlaced().contains(id), "请先摆放这件装饰");
        require(POSE.matcher(input[1]).matches(), "摆放位置有误");
        String[] pose = input[1].split(",");
        require(Integer.parseInt(pose[2]) < 360, "请选择有效角度");
        double x = Double.parseDouble(pose[0]);
        double z = Double.parseDouble(pose[1]);
        double radius = DEFAULTS.get(id).radius();
        require(clearOfBuildings(x, z, radius), "这里放不下，试试旁边的草地");

        //3、隐藏的装饰仍保留位置，再次摆放时不会重叠
        DEFAULTS.forEach((other, spot) -> {
            if (!other.equals(id)) {
                String saved = life.getLayout().get(other);
                String[] parts = saved == null ? null : saved.split(",");
                double otherX = parts == null ? spot.x() : Double.parseDouble(parts[0]);
                double otherZ = parts == null ? spot.z() : Double.parseDouble(parts[1]);
                require(Math.hypot(x - otherX, z - otherZ) >= radius + spot.radius(), "请给其他装饰留一点空间");
            }
        });

        life.setPreviousLayout(new HashMap<>(life.getLayout()));
        life.getLayout().put(id, input[1]);
    }

    private static boolean clearOfBuildings(double x, double z, double r) {
        return z >= 0.12 && Math.hypot(x / (4.77 - r), (z + 0.32) / (3.25 - r)) <= 1
                && (z >= 0.34 + r || Math.abs(x - 0.3) >= 1.12 + r)
                && (Math.abs(x - 1.97) >= 1.1 + r || Math.abs(z - 1.36) >= 0.4 + r)
                && Math.hypot(x + 1.17, z - 1.41) >= 0.23 + r
                && Math.hypot(x + 1.89, z + 0.46) >= 0.33 + r
                && Math.hypot(x - 2.93, z + 0.68) >= 0.5 + r
                && Math.abs(x) >= 0.2 + r;
    }

    private static void require(boolean valid, String message) {
        if (!valid) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
        }
    }
}
