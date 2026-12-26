package com.nippy.island.home.model;

// 以地块号为键存放在独立列。若旧版本收获或重种，过期记录不会影响新一茬。
public record CropShare(String kind, long readyAt, int coins) {
    public boolean matches(Plot plot) {
        return plot != null && plot.readyAt() == readyAt && plot.kind().equals(kind);
    }
}
