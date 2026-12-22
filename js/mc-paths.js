// Texturas do Minecraft que o editor usa além de block/* e item/* (lista compartilhada:
// tools/gerar_texturas.ps1 lê este arquivo, e o site usa a mesma lista ao abrir um .jar no navegador).
// Cada chave tem caminhos alternativos (versões diferentes do jogo), do preferido ao último recurso.
// "@64x32" = só aceita a textura com esse tamanho (versões novas mudaram o formato de alguns mobs).
window.MC_PATHS = {
  "entity/shield": ["entity/shield/shield_base_nopattern", "entity/shield_base_nopattern"],
  "entity/xp_orb": ["entity/experience/experience_orb", "entity/experience_orb"],
  "gui/icons": ["gui/icons"],
  "gui/heart_full": ["gui/sprites/hud/heart/full"],
  "gui/heart_half": ["gui/sprites/hud/heart/half"],
  "gui/heart_golden": ["gui/sprites/hud/heart/absorbing_full"],
  "gui/food_full": ["gui/sprites/hud/food_full"],
  "gui/armor_full": ["gui/sprites/hud/armor_full"],
  "mob/zombie": ["entity/zombie/zombie@64x64"],
  "mob/husk": ["entity/zombie/husk@64x64"],
  "mob/drowned": ["entity/zombie/drowned@64x64"],
  "mob/skeleton": ["entity/skeleton/skeleton@64x32"],
  "mob/stray": ["entity/skeleton/stray@64x32"],
  "mob/wither_skeleton": ["entity/skeleton/wither_skeleton@64x32"],
  "mob/creeper": ["entity/creeper/creeper@64x32"],
  "mob/enderman": ["entity/enderman/enderman@64x32"],
  "mob/spider": ["entity/spider/spider@64x32"],
  "mob/cave_spider": ["entity/spider/cave_spider@64x32"],
  "mob/pig": ["entity/pig/pig@64x32", "entity/pig/pig_temperate@64x32"],
  "mob/cow": ["entity/cow/cow@64x32", "entity/cow/cow_temperate@64x32"],
  "mob/sheep": ["entity/sheep/sheep@64x32"],
  "mob/sheep_wool": ["entity/sheep/sheep_fur@64x32", "entity/sheep/sheep_wool@64x32"],
  "mob/chicken": ["entity/chicken@64x32", "entity/chicken/chicken_temperate@64x32"],
  "mob/wolf": ["entity/wolf/wolf@64x32"],
  "mob/horse": ["entity/horse/horse_brown@64x64"],
  "mob/horse_white": ["entity/horse/horse_white@64x64"],
  "mob/horse_black": ["entity/horse/horse_black@64x64"],
  "mob/villager": ["entity/villager/villager@64x64"],
  "mob/iron_golem": ["entity/iron_golem/iron_golem@128x128"],
  "mob/slime": ["entity/slime/slime@64x32"],
  "mob/blaze": ["entity/blaze@64x32", "entity/blaze/blaze@64x32"],
  "mob/piglin": ["entity/piglin/piglin@64x64"],
  "mob/zombified_piglin": ["entity/piglin/zombified_piglin@64x64"]
};
