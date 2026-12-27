package com.nippy.island.life;

import com.nippy.island.construction.ConstructionService;
import com.nippy.island.decoration.LayoutService;
import com.nippy.island.exploration.ExplorationService;
import com.nippy.island.exploration.VoyageService;
import com.nippy.island.farming.FarmingService;
import com.nippy.island.fishing.AquariumService;
import com.nippy.island.fishing.FishingService;
import com.nippy.island.home.model.CatLook;
import com.nippy.island.home.model.IslandEntity;
import com.nippy.island.home.model.LifeState;
import com.nippy.island.home.model.TravelAvatar;
import com.nippy.island.kitchen.KitchenService;
import com.nippy.island.nature.IslandNature;
import com.nippy.island.pet.PetService;

import java.time.ZonedDateTime;

import static com.nippy.island.common.Rules.invalid;

// 将生活操作分派到对应领域。领域规则只修改本次存档，事务和版本由应用层统一管理。
public final class LifeService {

    private LifeService() {
    }

    public static void apply(IslandEntity island, LifeDTO input, ZonedDateTime time) {
        //1、所有规则使用同一服务端时间，避免跨日分歧
        long now = time.toInstant().toEpochMilli();
        String today = time.toLocalDate().toString();
        String value = input.value() == null ? "" : input.value().strip();
        LifeState life = island.getLife();
        boolean emptyTank = life.getTank().isEmpty();
        var dining = island.getFarm().getKitchen().getRestaurant();
        if(dining.shift!=null){
            switch(input.type()){
                case FEED, COOK, SERVE, SOUP, EAT, VOYAGE, EXPLORE, LAYOUT, STOW, RESTORE, RESET_ITEM,
                        RESET_LAYOUT, UNDO_LAYOUT -> throw invalid("小猫正在招待客人，打烊后再来吧");
                default -> {}
            }
        }

        if (island.getFarm().getKitchen().getJob() != null) {
            switch (input.type()) {
                case SOUP, SERVE, EAT, FEED -> throw invalid("小猫正在掌勺，稍后再来吧");
                default -> {}
            }
        }

        //2、指令只在这里解析，领域服务无需依赖外部请求 DTO
        switch (input.type()) {
            case AVATAR -> TravelAvatar.choose(island, input.avatar());
            case CAT_LOOK -> island.setCatLook(CatLook.checked(input.catLook()));
            case CAT_PIN -> island.getCatStyles().save(island, input.catLook());
            case CAT_APPLY -> island.getCatStyles().apply(island, value);
            case CAT_UNPIN -> island.getCatStyles().remove(value);
            case NAME_CAT -> PetService.rename(life, value, now);
            case PET -> PetService.pet(life, today, now);
            case FEED -> PetService.feed(island, now);
            case OPEN, PAUSE, RESUME_SHIFT, CLOSE, TICK, HELP -> dining.handle(island,input.type().name(),value,now);
            case SOUP -> KitchenService.vegetableSoup(island);
            case COOK -> KitchenService.cook(island.getFarm(), value, now);
            case SERVE -> KitchenService.serve(island.getFarm().getKitchen(), value);
            case STORE -> KitchenService.store(island.getFarm().getKitchen(), value);
            case EAT -> KitchenService.eat(island, value);
            case IRRIGATE -> FarmingService.irrigate(island, now, today);
            case GUIDE -> {
                if (!"start".equals(value) && !"skip".equals(value)) throw invalid("请选择指引状态");
                island.getFarm().setGuide("start".equals(value));
            }

            case COLLECT -> IslandNature.collect(island, value, now);
            case SNOWMAN -> IslandNature.snowman(island, now);
            case WISH -> IslandNature.wish(island, now, today);

            case CAST -> FishingService.cast(island, now);
            case REEL -> FishingService.reel(island, now);
            case SELL -> FishingService.sell(island, value);
            case RELEASE -> FishingService.release(life, value, now);
            case TANK -> FishingService.display(life, value);
            case UNTANK -> FishingService.withdraw(life, value);

            case FISH_FEED -> AquariumService.feed(island, value, today, now);
            case TANK_PLACE -> AquariumService.move(island, value);
            case VOYAGE -> VoyageService.start(island, value, today, now);
            case CHOOSE -> VoyageService.choose(island, value);
            case LAND -> VoyageService.land(island, now);

            case UPGRADE -> ConstructionService.upgrade(island, now);
            case HOUSE -> ConstructionService.chooseHouse(life, value);
            case BUILD -> ConstructionService.build(island, value, now);

            case EXPLORE -> ExplorationService.explore(island, value, today, now);
            case SOUVENIR -> ExplorationService.souvenir(island, value, today, now);

            case LAYOUT -> LayoutService.move(island, value);
            case STOW -> LayoutService.stow(island, value);
            case RESTORE -> LayoutService.restore(island, value);
            case RESET_ITEM -> LayoutService.resetItem(island, value);
            case RESET_LAYOUT -> LayoutService.resetAll(island);
            case UNDO_LAYOUT -> LayoutService.undo(island);
            default -> throw invalid("小岛还没有这种玩法");
        }

        if (input.type() == LifeDTO.Type.BUILD && !"garden".equals(value)) {
            LayoutService.placeNew(island, value);
        }
        if (emptyTank && !life.getTank().isEmpty()) {
            LayoutService.placeNew(island, "tank");
        }
    }
}
