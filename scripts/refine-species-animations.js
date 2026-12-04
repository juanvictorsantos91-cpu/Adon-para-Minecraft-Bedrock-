import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { dragonBalance } from "../src/species/balance.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const species = Object.keys(dragonBalance);
const animationsDir = path.join(root, "bedrock/resource_pack/animations");
const geometryDir = path.join(root, "bedrock/resource_pack/models/entity");

const tailMotion = {
  walk: [
    "math.sin(query.anim_time * 6) * 8",
    "math.sin(query.anim_time * 6 + 0.45) * 6",
    "math.sin(query.anim_time * 6 + 0.9) * 5"
  ],
  fly: [
    "math.sin(query.anim_time * 4) * 8",
    "math.sin(query.anim_time * 4 + 0.45) * 7",
    "math.sin(query.anim_time * 4 + 0.9) * 6"
  ]
};

for (const id of species) {
  const animationPath = path.join(animationsDir, `dragon_${id}.animation.json`);
  const geometryPath = path.join(geometryDir, `dragon_${id}.geo.json`);
  const [animationFile, geometryFile] = await Promise.all([
    readFile(animationPath, "utf8").then(JSON.parse),
    readFile(geometryPath, "utf8").then(JSON.parse)
  ]);
  const bones = new Set(geometryFile["minecraft:geometry"]?.[0]?.bones?.map((bone) => bone.name) ?? []);
  const animations = animationFile.animations ?? {};
  const idle = animations[`animation.dragon_survival.${id}.idle`];
  if (idle && bones.has("jaw")) {
    idle.bones ??= {};
    idle.bones.jaw = { rotation: ["math.sin(query.anim_time * 1.8) * 1.5", 0, 0] };
  }

  for (const [state, motion] of Object.entries(tailMotion)) {
    const animation = animations[`animation.dragon_survival.${id}.${state}`];
    if (!animation) continue;
    animation.bones ??= {};
    ["tail_base", "tail_mid", "tail_tip"].forEach((bone, index) => {
      if (bones.has(bone)) animation.bones[bone] = { rotation: [0, motion[index], 0] };
    });
  }

  await writeFile(animationPath, `${JSON.stringify(animationFile, null, 2)}\n`);
}

console.log(`Applied shared idle jaw and articulated tail animation to ${species.length} dragon species.`);
