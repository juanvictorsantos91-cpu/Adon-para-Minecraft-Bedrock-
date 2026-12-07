import { ActionFormData } from "@minecraft/server-ui";

const GUIDE_ITEM = "dragon_survival:dragon_guide";

const species = [
  ["Fogo","Região quente, vulcânica, desertos e savanas.","Carne e animais terrestres; prefere bovina, suína e carneiro.","Territorial e protetor do ninho.","Sopro de fogo, projéteis flamejantes e ataques de área. Ascensão flamejante é uma ação de alto custo."],
  ["Água","Rios, oceanos, cachoeiras e manguezais.","Peixes e animais aquáticos; prefere salmão, bacalhau e peixe tropical.","Cauteloso, protetor e ligado à água.","Respiração subaquática temporária; recuperação favorecida por recursos aquáticos. Habilidades ofensivas ainda em consolidação."],
  ["Gelo","Neve, geleiras, picos congelados e oceanos congelados.","Peixes e animais de biomas frios; prefere salmão, bacalhau e coelho.","Reservado, cauteloso e defensivo.","Manipulação de frio e gelo está em desenvolvimento; não há habilidade final confirmada."],
  ["Elétrico","Montanhas, regiões frias, planaltos expostos e grandes altitudes.","Peixes e pequenos animais; prefere salmão e bacalhau.","Independente e territorial; tende a viver sozinho.","Descargas elétricas e impulso pelas asas. Adultos saudáveis podem realizar ritual coletivo de tempestade. Maior altitude e segunda maior distância de voo."],
  ["Terra","Florestas, planícies vegetadas, selvas, colinas arborizadas e cavernas.","Animais terrestres e minerais; prefere bovina, carneiro, pepitas de ferro e cobre.","Calmo, protetor, escavador e explorador.","Escavação e exploração subterrânea. É a maior espécie e pode migrar com grupos de Lava."],
  ["Lava","Pode viver em qualquer região; recupera energia mais rápido em áreas quentes e vulcânicas.","Carne e alimentos especiais; prefere bovina, carne cozida e creme de magma.","Confiante e territorial; tolera a passagem migratória de Terra.","Asas incendiadas durante o voo e adaptação ao calor. NUNCA pode ser montado."],
  ["Vento","Planícies abertas, costas, savanas, correntes de ar e altitude.","Carne, pequenos animais e peixes; prefere coelho, frango e salmão.","Curioso, independente e explorador.","Planagem com correntes de ar e rajada defensiva. Possui quatro asas e o maior alcance de voo."],
  ["Som","Cavernas, vales rochosos, cânions, florestas e penhascos.","Pequenos animais, peixes e carne; prefere coelho, frango e salmão.","Observador e cauteloso; vive em grupos pequenos.","Ecolocalização, percepção de vibrações, onda de impacto sonora e rugido desorientador."],
  ["Veneno","Pântanos, manguezais, selvas e florestas densas/escuras.","Criaturas venenosas e plantas; prefere aranhas, abelhas, cogumelos e vegetais.","Cauteloso, furtivo e predominantemente solitário.","Ataques de veneno e névoa de camuflagem em locais sombreados. Tem corpo serpentino e duas patas."],
  ["Areia","Desertos, terras áridas, badlands e dunas quentes.","Carne e pequenos animais; prefere coelho, frango e carneiro.","Territorial, paciente e atento a vibrações.","Escavar sob a areia, emboscar por baixo e levantar cortinas/tempestades de areia; habilidades ainda em validação."],
  ["Luz","Planícies abertas, áreas ensolaradas e florestas floridas.","Peixes, pequenos animais e insetos; prefere salmão, coelho e frango.","Atento, protetor e relativamente sociável.","Clarão, feixe concentrado e pulso ofuscante. Não possui Aura Protetora."],
  ["Plasma","Planaltos expostos, costas ventosas e grandes altitudes durante tempestades.","Carne e pequenos animais; prefere coelho, frango e salmão.","Muito cauteloso, solitário, nômade e extremamente raro.","Sopro, descarga e projétil de plasma, sobrecarga e ocultação pela redução do brilho. Surgimento em tempestades ainda experimental."],
  ["Ácido","Cavernas úmidas, pântanos, cavernas ácidas e florestas densas.","Carne, pequenos animais e insetos; prefere coelho, aranhas e frango.","Paciente, cauteloso e predominantemente solitário.","Jatos e projéteis corrosivos e poças temporárias. Corrosão deve ser limitada para não destruir construções indiscriminadamente."],
  ["Radioativo","Cavernas minerais profundas e regiões subterrâneas com cristais.","Carne, pequenos animais e minerais; prefere bovina, coelho, pepitas de ferro e redstone.","Solitário, cauteloso e atento à própria sobrecarga.","Pulso energético, raio e campo de exposição acumulativa. É diferente do veneno."],
  ["Sombra","Cavernas escuras, florestas sombrias e ambientes noturnos.","Carne, pequenos animais e criaturas de cavernas; prefere coelho, frango e aranhas.","Muito cauteloso, furtivo e solitário.","Manto sombrio, ocultação, deslocamento curto entre sombras e ataques umbrais; favorecido pela escuridão."]
];

function showGeneral(player) {
  const form = new ActionFormData()
    .title("Livro dos Dragões — Guia")
    .body("REGRAS GERAIS\n\n• Energia, fome e saúde são indicadores separados. O MIS avalia os três em conjunto.\n• A alimentação e a recuperação variam conforme a espécie.\n• A montaria foi projetada para dragões adultos e domesticados. O Dragão de Lava nunca pode ser montado.\n• Algumas habilidades descritas ainda são experimentais ou aguardam efeitos completos no Minecraft.\n\nMONTARIA — ESTADO ATUAL\nDOMESTICAÇÃO\nAproxime-se e ofereça alimentos favoritos da espécie. Cada alimento favorito aumenta a confiança em 20%; alimentos comuns aceitos aumentam 10%. Ao chegar a 100%, o dragão forma vínculo permanente com o jogador.\n\nATALHO CRIATIVO\nA Essência do Vínculo Dracônico domestica instantaneamente qualquer espécie, sem etapas de confiança. O item aparece no inventário criativo e não possui receita de fabricação.\n\nMONTARIA\nSomente dragões adultos e domesticados aceitam a sela. O Dragão de Lava nunca pode ser montado.\n\nUse o botão abaixo para consultar uma espécie.");
  form.button("Ver as 15 espécies").button("Voltar ao índice");
  form.show(player).then(r => { if (!r.canceled && r.selection === 0) showIndex(player); }).catch(() => {});
}

function showSpecies(player, index) {
  const [name, habitat, diet, behavior, abilities] = species[index];
  const form = new ActionFormData()
    .title("Dragão de " + name)
    .body("HABITAT\n" + habitat + "\n\nALIMENTAÇÃO\n" + diet + "\n\nCOMPORTAMENTO\n" + behavior + "\n\nFUNÇÕES E HABILIDADES\n" + abilities + "\n\nMONTARIA\nSomente adulto e domesticado. A confiança é construída com alimentos; a Essência do Vínculo Dracônico, disponível no Criativo, domestica instantaneamente. Exceção: Dragão de Lava não é montável.\n\nNota: esta ficha descreve o projeto. Recursos marcados como experimentais podem ainda não produzir todos os efeitos no jogo.");
  form.button("Espécie anterior").button("Índice de espécies").button("Próxima espécie");
  form.show(player).then(r => {
    if (r.canceled) return;
    if (r.selection === 0) showSpecies(player, (index + species.length - 1) % species.length);
    if (r.selection === 1) showIndex(player);
    if (r.selection === 2) showSpecies(player, (index + 1) % species.length);
  }).catch(() => {});
}

function showIndex(player) {
  const form = new ActionFormData()
    .title("Livro dos Dragões")
    .body("Escolha uma espécie para consultar habitat, alimentação, comportamento e habilidades.\n\nAs fichas distinguem funções planejadas de recursos ainda experimentais.");
  for (const [name] of species) form.button("Dragão de " + name);
  form.button("Regras gerais e montaria");
  form.show(player).then(r => {
    if (r.canceled) return;
    if (r.selection < species.length) showSpecies(player, r.selection);
    else showGeneral(player);
  }).catch(() => {});
}

export function registerDragonGuide(world, system) {
  const signal = world.afterEvents?.itemUse;
  if (!signal?.subscribe) return false;
  signal.subscribe(event => {
    if (event.itemStack?.typeId !== GUIDE_ITEM) return;
    const player = event.source;
    if (!player || player.typeId !== "minecraft:player") return;
    system.run(() => showIndex(player));
  });
  return true;
}
