import { initializeDragonPersonality } from "./personality-writer.js";
import { getLifeStage, LIFE_STAGE_TICKS } from "../../ai/life-cycle.js";

const ENTITY_PREFIX = "dragon_survival:";
const STAGE_ORDER = ["hatchling", "juvenile", "adult"];

function normalizeSpawnCause(cause) {
  const value = typeof cause === "string" ? cause : cause?.id ?? "";
  return /born/i.test(String(value)) ? "born" : "summoned";
}

function readAgeTicks(tags, currentTick) {
  const spawnTag = tags.find(tag => tag.startsWith("ds:spawn_tick:"));
  if (!spawnTag) return null;
  const spawnTick = Number(spawnTag.slice("ds:spawn_tick:".length));
  if (!Number.isFinite(spawnTick)) return null;
  return Math.max(0, currentTick - spawnTick);
}

function replaceStageTag(entity, from, to) {
  if (from) entity.removeTag(`ds:stage:${from}`);
  entity.addTag(`ds:stage:${to}`);
}

/**
 * Inicializa identidade persistente de um dragão ao nascer ou no primeiro tick.
 * Reprocessar uma entidade é seguro: traços existentes e spawn_tick não são sobrescritos.
 *
 * A fase adulta nunca é atribuída por omissão: um filhote nascido no mundo entra como
 * hatchling e cresce pelo ciclo de vida (ver `refreshDragonLifeStage`). Ovos de invocação,
 * comandos de invocação e dragões já existentes antes desta regra continuam adultos,
 * porque o item de invocação é uma escolha do jogador e não um nascimento.
 */
export function initializeDragonEntity(entity, currentTick = 0, options = {}) {
  if (!entity || typeof entity.getTags !== "function" ||
      typeof entity.addTag !== "function" || typeof entity.typeId !== "string") {
    throw new TypeError("Entidade Bedrock válida é necessária para inicializar o dragão.");
  }
  if (!entity.typeId.startsWith(ENTITY_PREFIX)) return null;

  const species = entity.typeId.slice(ENTITY_PREFIX.length).replace(/_dragon$/, "");
  if (!/^(?:fire|water|electric|ice|earth|lava|wind|sound|poison|plasma|acid|sand|light|radioactive|shadow)$/.test(species)) {
    return null;
  }

  const personality = initializeDragonPersonality(entity, {
    species,
    seed: entity.id ?? entity.typeId
  });
  const tags = entity.getTags();
  const spawnTag = tags.find(tag => tag.startsWith("ds:spawn_tick:"));
  let spawnTickInitialized = false;
  if (!spawnTag) {
    const tick = Number.isInteger(currentTick) && currentTick >= 0 ? currentTick : 0;
    entity.addTag(`ds:spawn_tick:${tick}`);
    spawnTickInitialized = true;
  }
  if (!tags.includes("ds:dragon")) entity.addTag("ds:dragon");
  if (!tags.includes(`ds:species:${species}`)) entity.addTag(`ds:species:${species}`);
  if (!tags.some(tag => tag.startsWith("ds:energy:"))) entity.addTag("ds:energy:100");
  if (!tags.some(tag => tag.startsWith("ds:hunger:"))) entity.addTag("ds:hunger:100");

  let lifeStage = null;
  if (!tags.some(tag => tag.startsWith("ds:stage:"))) {
    const requested = STAGE_ORDER.includes(options.lifeStage) ? options.lifeStage : null;
    const spawnCause = normalizeSpawnCause(options.spawnCause);
    lifeStage = requested ?? (spawnCause === "born" ? "hatchling" : "adult");
    entity.addTag(`ds:stage:${lifeStage}`);
    entity.addTag(`ds:stage_source:${requested ? "explicit" : spawnCause}`);
  }

  return { species, personality, spawnTickInitialized, lifeStage };
}

/**
 * Refaz a etapa de vida a partir da idade real do dragão (diferença entre o tick atual e
 * `ds:spawn_tick`). Só cresce: hatchling → juvenile → adult. Nunca rebaixa uma etapa já
 * marcada, porque uma invocação não é um nascimento e uma correção de dados não pode
 * transformar um adulto em filhote.
 */
export function refreshDragonLifeStage(entity, currentTick = 0) {
  if (!entity || typeof entity.getTags !== "function" || typeof entity.addTag !== "function") {
    throw new TypeError("Entidade Bedrock válida é necessária para atualizar a fase de vida.");
  }
  const tags = entity.getTags();
  const currentStage = STAGE_ORDER.find(stage => tags.includes(`ds:stage:${stage}`)) ?? null;
  if (!currentStage) return null;
  if (currentStage === "adult") return currentStage;
  const ageTicks = readAgeTicks(tags, Number.isFinite(currentTick) ? currentTick : 0);
  if (ageTicks === null) return currentStage;
  const grown = getLifeStage(ageTicks);
  if (STAGE_ORDER.indexOf(grown) <= STAGE_ORDER.indexOf(currentStage)) return currentStage;
  replaceStageTag(entity, currentStage, grown);
  return grown;
}
