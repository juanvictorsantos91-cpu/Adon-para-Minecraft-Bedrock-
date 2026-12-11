/**
 * Regras compartilhadas da sela vanilla para Dragon Survival.
 * A inscrição do evento fica exclusivamente em dragon-domestication.js.
 * Isso evita dois listeners concorrentes no mesmo before-event.
 */
export const SADDLE_ITEM_ID = "minecraft:saddle";
export const MOUNTED_TAG = "ds:mounted";
export const SADDLED_TAG = "ds:saddled";

export function canUseSaddleOnDragon(entity) {
  if (!entity || typeof entity.typeId !== "string" ||
      !entity.typeId.startsWith("dragon_survival:")) return false;

  const species = entity.typeId.slice("dragon_survival:".length).replace(/_dragon$/, "");
  if (species === "lava") return false;

  const tags = typeof entity.getTags === "function" ? entity.getTags() : [];
  return tags.includes("ds:stage:adult") &&
    tags.includes("ds:tamed") &&
    !tags.includes(MOUNTED_TAG);
}
