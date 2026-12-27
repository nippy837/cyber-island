package com.nippy.island.kitchen;

import static com.nippy.island.common.Rules.require;

import java.util.List;

/**
 * 单次接管或完成一个手势。坐标是物体局部坐标，第三项是距按下经过的毫秒数。
 * 只在请求中短暂使用稀疏样本，不把触摸轨迹写进存档。客户端不决定收益或结算时刻。
 */
public record WorkGesture(
        String id,
        String kind,
        boolean begin,
        List<List<Double>> path,
        String item,
        Double angle) {

    private static final String INVALID = "请在当前厨具上试试拖动";
    private static final int MAX_SAMPLES = 48;
    private static final int MAX_DURATION = 12_000;

    record Trace(
            double startX,
            double startY,
            double x,
            double y,
            int ms,
            double length,
            double width,
            double turn,
            int moving,
            int mask) {

        boolean cut() {
            return ms >= 70 && startY <= .42 && y >= .64 && y - startY >= .36;
        }

        boolean pour() {
            return ms >= 180 && startX <= .34 && x >= .72 && y >= .5 && y - startY >= .32;
        }

        boolean stir() {
            return ms >= 360 && moving >= 5 && turn >= 1.25 * Math.PI;
        }

        boolean heat(String recipe) {
            double ideal = switch (recipe) {
                case "tomatoSoup" -> .49;
                case "pumpkinSoup" -> .38;
                default -> .62;
            };
            return ms >= 140 && width >= .1 - 1e-6 && Math.abs(x - ideal) <= .14 + 1e-6;
        }

        boolean clean() {
            return ms >= 400 && length >= .85 && Integer.bitCount(mask) >= 6;
        }

        boolean deliver() {
            return ms >= 160 && startX <= .34 && x >= .72;
        }
    }

    private static boolean valid(Double v, double high) {
        return v != null && v >= 0 && v <= high;
    }

    private static int cell(double x, double y) {
        return 1 << (Math.min(5, (int) (x * 6)) + 6 * Math.min(3, (int) (y * 4)));
    }

    Trace trace() {
        require(id != null && !id.isEmpty() && id.length() <= 96 && kind != null, INVALID);
        if (begin) {
            require(path == null || path.isEmpty(), INVALID);
            return null;
        }
        require(path != null && path.size() >= 3 && path.size() <= MAX_SAMPLES, INVALID);
        double firstX = 0, firstY = 0, lo = 1, hi = 0;
        double x = 0, y = 0, t = -1, length = 0, turn = 0;
        int mask = 0, moving = 0;
        for (var point : path) {
            require(point != null && point.size() == 3
                    && valid(point.get(0), 1) && valid(point.get(1), 1)
                    && valid(point.get(2), MAX_DURATION), INVALID);
            double a = point.get(0), b = point.get(1), time = point.get(2);
            require(t < 0 ? time == 0 : time > t, INVALID);
            lo = Math.min(lo, a);
            hi = Math.max(hi, a);
            if (t < 0) {
                firstX = a;
                firstY = b;
                mask = cell(a, b);
            } else {
                double dx = a - x, dy = b - y;
                double distance = Math.hypot(dx, dy);
                length += distance;
                // 沿线段采样，低帧率或慢设备也能洗掉指尖实际划过的格子。
                int n = Math.max(1, (int) Math.ceil(distance * 12));
                for (int i = 1; i < n; i++) mask |= cell(x + dx * i / n, y + dy * i / n);
                mask |= cell(a, b);

                // 以锅心为原点累计两个方向的有效角度。跳过穿过锅心、抖动和瞬间对穿。
                double u = x - .5, v = y - .5, r = a - .5, s = b - .5;
                if (Math.hypot(u, v) >= .09 && Math.hypot(r, s) >= .09) {
                    double arc = Math.abs(Math.atan2(u * s - v * r, u * r + v * s));
                    if (arc >= .01 && arc <= Math.PI * .75 && arc <= .05 * (time - t)) {
                        turn += arc;
                        moving++;
                    }
                }
            }
            x = a;
            y = b;
            t = time;
        }
        return new Trace(firstX, firstY, x, y, (int) t, length, hi - lo, turn, moving, mask);
    }
}
