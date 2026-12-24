# Índice técnico das 262 páginas de Nascente

[Voltar ao guia de mudanças e pendências](sistemas-262.md)

Cada número corresponde à posição física no arquivo `codigos-sistemas(1).pdf`. O sumário interno usa outra numeração. A referência de origem aponta o módulo e, quando disponível, uma declaração do trecho. Em páginas de transição, os dois assuntos podem compartilhar a mesma linha.

**Adaptado** indica que a regra principal tem uma versão jogável em Valdória. **Parcial** indica que só parte da seção está presente ou que a arquitetura mudou. **Externo** marca uma função específica do motor de origem que ficou de fora. Os arquivos indicados são os pontos de comparação no projeto. Nenhuma dessas classificações significa equivalência integral de código ou de testes com Rust.

| Página | Referência de origem | Assunto | Cobertura | Arquivos de Valdória |
|---:|---|---|---|---|
| 1 | `lib.rs` · `primary_items.rs` | Itens primários, dano e durabilidade | Adaptado | `gear.ts` · `kit.ts` |
| 2 | `primary_items.rs` · `primary_answers` | Itens primários, dano e durabilidade | Adaptado | `gear.ts` · `kit.ts` |
| 3 | `primary_items.rs` · `durability.rs` | Itens primários, dano e durabilidade | Adaptado | `gear.ts` · `kit.ts` |
| 4 | `durability.rs` · `equipment.rs` | Leitura, gravação e espaços de equipamento | Adaptado | `gear.ts` · `kit.ts` |
| 5 | `equipment.rs` · `cooldowns.rs` | Leitura, gravação e espaços de equipamento | Adaptado | `gear.ts` · `kit.ts` |
| 6 | `cooldowns.rs` · `ticks` | Tempo de recarga, ações e animação de uso | Parcial | `works.ts` · `hero.ts` |
| 7 | `cooldowns.rs` · `item_abilities.rs` | Tempo de recarga, ações e animação de uso | Parcial | `works.ts` · `hero.ts` |
| 8 | `item_abilities.rs` · `use_animation.rs` · `items.rs` | Tempo de recarga, ações e animação de uso | Parcial | `works.ts` · `hero.ts` |
| 9 | `items.rs` · `ToolRule` | Efeitos consumíveis, sobras e pilhas | Adaptado | `kit.ts` · `works.ts` |
| 10 | `items.rs` · `ItemInfo` | Efeitos consumíveis, sobras e pilhas | Adaptado | `kit.ts` · `works.ts` |
| 11 | `items.rs` · `CRAFT_REMAINDERS` | Efeitos consumíveis, sobras e pilhas | Adaptado | `kit.ts` · `works.ts` |
| 12 | `items.rs` · `sound_event` | Efeitos consumíveis, sobras e pilhas | Adaptado | `kit.ts` · `works.ts` |
| 13 | `items.rs` · `same_extra` | Igualdade, metadados e ordem de registro | Parcial | `gear.ts` |
| 14 | `items.rs` · `listing` | Catálogo de instrumentos e discos | Externo | `gear.ts` |
| 15 | `items.rs` · `finished` | Catálogo de instrumentos e discos | Externo | `gear.ts` |
| 16 | `items.rs` · `load_tags` | Conjuntos de identificadores de itens e fluidos | Parcial | `blocks.ts` · `content.ts` |
| 17 | `items.rs` · `entity_spec` | Visibilidade de criaturas e objetos equipados | Parcial | `monster-mind.ts` · `hero-armor.ts` |
| 18 | `items.rs` · `worn_mob_visibility` | Visibilidade de criaturas e objetos equipados | Parcial | `monster-mind.ts` · `hero-armor.ts` |
| 19 | `items.rs` · `catalog` | Catálogo, registro de dados e extensões | Parcial | `gear.ts` · `kit.ts` |
| 20 | `items.rs` | Catálogo, registro de dados e extensões | Parcial | `gear.ts` · `kit.ts` |
| 21 | `items.rs` | Catálogo, registro de dados e extensões | Parcial | `gear.ts` · `kit.ts` |
| 22 | `items.rs` · `load_registry_tags` | Catálogo, registro de dados e extensões | Parcial | `gear.ts` · `kit.ts` |
| 23 | `items.rs` · `for_tests` | Catálogo, registro de dados e extensões | Parcial | `gear.ts` · `kit.ts` |
| 24 | `items.rs` · `can_destroy_block` | Ferramenta adequada, desgaste e dano | Adaptado | `gear.ts` · `mining.ts` · `works.ts` |
| 25 | `items.rs` · `mining_damage` | Ferramenta adequada, desgaste e dano | Adaptado | `gear.ts` · `mining.ts` · `works.ts` |
| 26 | `items.rs` · `inline_loot_table_with_tool` | Ferramenta adequada, desgaste e dano | Adaptado | `gear.ts` · `mining.ts` · `works.ts` |
| 27 | `items.rs` · `block_drops` | Queda de blocos e recompensa por entidade | Adaptado | `works.ts` · `kit.ts` |
| 28 | `items.rs` · `loot_table_with_target` | Queda de blocos e recompensa por entidade | Adaptado | `works.ts` · `kit.ts` |
| 29 | `items.rs` · `loot_sequence` | Queda de blocos e recompensa por entidade | Adaptado | `works.ts` · `kit.ts` |
| 30 | `items.rs` · `entity_drops_with_target` | Queda de blocos e recompensa por entidade | Adaptado | `works.ts` · `kit.ts` |
| 31 | `items.rs` · `evaluate` | Condições, pesos, seleção e tabelas aninhadas | Parcial | `kit.ts` · `works.ts` |
| 32 | `items.rs` · `BlockLootRoll` | Condições, pesos, seleção e tabelas aninhadas | Parcial | `kit.ts` · `works.ts` |
| 33 | `items.rs` · `attacker_level` | Condições, pesos, seleção e tabelas aninhadas | Parcial | `kit.ts` · `works.ts` |
| 34 | `items.rs` | Condições, pesos, seleção e tabelas aninhadas | Parcial | `kit.ts` · `works.ts` |
| 35 | `items.rs` · `effective_weight` | Condições, pesos, seleção e tabelas aninhadas | Parcial | `kit.ts` · `works.ts` |
| 36 | `items.rs` · `expand` | Condições, pesos, seleção e tabelas aninhadas | Parcial | `kit.ts` · `works.ts` |
| 37 | `items.rs` · `tag_items` | Condições, pesos, seleção e tabelas aninhadas | Parcial | `kit.ts` · `works.ts` |
| 38 | `items.rs` · `nested` | Condições, pesos, seleção e tabelas aninhadas | Parcial | `kit.ts` · `works.ts` |
| 39 | `items.rs` | Componentes, conteúdo de recipientes e modificações | Parcial | `kit.ts` · `gear.ts` |
| 40 | `items.rs` | Componentes, conteúdo de recipientes e modificações | Parcial | `kit.ts` · `gear.ts` |
| 41 | `items.rs` | Componentes, conteúdo de recipientes e modificações | Parcial | `kit.ts` · `gear.ts` |
| 42 | `items.rs` | Componentes, conteúdo de recipientes e modificações | Parcial | `kit.ts` · `gear.ts` |
| 43 | `items.rs` | Componentes, conteúdo de recipientes e modificações | Parcial | `kit.ts` · `gear.ts` |
| 44 | `items.rs` | Componentes, conteúdo de recipientes e modificações | Parcial | `kit.ts` · `gear.ts` |
| 45 | `items.rs` · `loot_namespaced` | Componentes, conteúdo de recipientes e modificações | Parcial | `kit.ts` · `gear.ts` |
| 46 | `items.rs` · `apply_loot` | Componentes, conteúdo de recipientes e modificações | Parcial | `kit.ts` · `gear.ts` |
| 47 | `items.rs` · `bucket_contents` | Baldes, efeitos por morte e testes de componentes | Parcial | `works.ts` · `engine.ts` · `kit.ts` |
| 48 | `items.rs` · `an_empty_component_has_no_effects` | Baldes, efeitos por morte e testes de componentes | Parcial | `works.ts` · `engine.ts` · `kit.ts` |
| 49 | `items.rs` · `teleport_effect_keeps_numeric_particle_flags` | Baldes, efeitos por morte e testes de componentes | Parcial | `works.ts` · `engine.ts` · `kit.ts` |
| 50 | `items.rs` · `weapon_damage_comes_from_the_stack` | Dados externos, instrumentos e contexto de ferramenta | Parcial | `gear.ts` · `works.ts` |
| 51 | `items.rs` · `content_mod_songs_load_under_their_namespace` | Dados externos, instrumentos e contexto de ferramenta | Parcial | `gear.ts` · `works.ts` |
| 52 | `items.rs` | Dados externos, instrumentos e contexto de ferramenta | Parcial | `gear.ts` · `works.ts` |
| 53 | `items.rs` · `a_pack_filter_hides_the_roots_tag_file` | Dados externos, instrumentos e contexto de ferramenta | Parcial | `gear.ts` · `works.ts` |
| 54 | `items.rs` · `attribute_modifiers_come_from_the_stack` | Dados externos, instrumentos e contexto de ferramenta | Parcial | `gear.ts` · `works.ts` |
| 55 | `items.rs` | Dados externos, instrumentos e contexto de ferramenta | Parcial | `gear.ts` · `works.ts` |
| 56 | `items.rs` · `inline_fishing_keeps_the_actual_tool_context` | Dados externos, instrumentos e contexto de ferramenta | Parcial | `gear.ts` · `works.ts` |
| 57 | `items.rs` · `oversized_drops_split_into_full_stacks` | Pilha excedente, tabelas de recompensas e contexto | Parcial | `kit.ts` · `works.ts` |
| 58 | `items.rs` · `wall_blocks_use_the_standing_blocks_table` | Pilha excedente, tabelas de recompensas e contexto | Parcial | `kit.ts` · `works.ts` |
| 59 | `items.rs` | Pilha excedente, tabelas de recompensas e contexto | Parcial | `kit.ts` · `works.ts` |
| 60 | `items.rs` | Pilha excedente, tabelas de recompensas e contexto | Parcial | `kit.ts` · `works.ts` |
| 61 | `items.rs` | Pilha excedente, tabelas de recompensas e contexto | Parcial | `kit.ts` · `works.ts` |
| 62 | `items.rs` | Pilha excedente, tabelas de recompensas e contexto | Parcial | `kit.ts` · `works.ts` |
| 63 | `items.rs` · `match_block_reads_the_block_entity_components` | Pilha excedente, tabelas de recompensas e contexto | Parcial | `kit.ts` · `works.ts` |
| 64 | `items.rs` | Pilha excedente, tabelas de recompensas e contexto | Parcial | `kit.ts` · `works.ts` |
| 65 | `items.rs` · `an_unclaimed_condition_of_a_mods_kind_fails` | Pilha excedente, tabelas de recompensas e contexto | Parcial | `kit.ts` · `works.ts` |
| 66 | `items.rs` | Pilha excedente, tabelas de recompensas e contexto | Parcial | `kit.ts` · `works.ts` |
| 67 | `items.rs` · `function` | Atributos, poções, componentes e conteúdo | Parcial | `kit.ts` · `works.ts` |
| 68 | `items.rs` · `set_potion_gives_the_potion_its_contents` | Atributos, poções, componentes e conteúdo | Parcial | `kit.ts` · `works.ts` |
| 69 | `items.rs` · `a_kills_answer_draws_on_the_rolls_own_random` | Atributos, poções, componentes e conteúdo | Parcial | `kit.ts` · `works.ts` |
| 70 | `items.rs` · `the_largest_vanilla_level_is_read_in_full` | Atributos, poções, componentes e conteúdo | Parcial | `kit.ts` · `works.ts` |
| 71 | `items.rs` · `set_attributes_replaces_matching_entry` | Atributos, poções, componentes e conteúdo | Parcial | `kit.ts` · `works.ts` |
| 72 | `items.rs` · `copy_sources_reach_the_rolled_item` | Atributos, poções, componentes e conteúdo | Parcial | `kit.ts` · `works.ts` |
| 73 | `items.rs` · `copy_from_the_block_entity_place` | Atributos, poções, componentes e conteúdo | Parcial | `kit.ts` · `works.ts` |
| 74 | `items.rs` · `container_loot_fireworks_dyes_and_potion` | Atributos, poções, componentes e conteúdo | Parcial | `kit.ts` · `works.ts` |
| 75 | `items.rs` · `enchantment_active_check_never_holds_in_loot` | Encantamento, bloqueio, sobras e comparação de itens | Parcial | `kit.ts` · `gear.ts` |
| 76 | `items.rs` · `a_single_level_enchantment_draws_no_level` | Encantamento, bloqueio, sobras e comparação de itens | Parcial | `kit.ts` · `gear.ts` |
| 77 | `items.rs` · `mod_items_take_their_crafting_remainders` | Encantamento, bloqueio, sobras e comparação de itens | Parcial | `kit.ts` · `gear.ts` |
| 78 | `items.rs` · `blocks_attacks_tests` | Encantamento, bloqueio, sobras e comparação de itens | Parcial | `kit.ts` · `gear.ts` |
| 79 | `items.rs` · `shared_extra_tests` | Encantamento, bloqueio, sobras e comparação de itens | Parcial | `kit.ts` · `gear.ts` |
| 80 | `items.rs` · `mining.rs` | Velocidade de quebra e tempo por picareta | Adaptado | `mining.ts` · `mining.test.ts` |
| 81 | `mining.rs` · `ticks` | Velocidade de quebra e tempo por picareta | Adaptado | `mining.ts` · `mining.test.ts` |
| 82 | `mining.rs` · `block_breaking.rs` | Velocidade de quebra e tempo por picareta | Adaptado | `mining.ts` · `mining.test.ts` |
| 83 | `block_breaking.rs` · `breaking` | Quebra, remoção e entrega do material | Adaptado | `engine.ts` · `works.ts` |
| 84 | `block_breaking.rs` · `player_destroy.rs` | Quebra, remoção e entrega do material | Adaptado | `engine.ts` · `works.ts` |
| 85 | `player_destroy.rs` · `breaking.rs` | Rachaduras, geometria e luz da face | Parcial | `engine.ts` · `terrain.ts` |
| 86 | `breaking.rs` · `entity_geometry` | Rachaduras, geometria e luz da face | Parcial | `engine.ts` · `terrain.ts` |
| 87 | `breaking.rs` · `player_break_speed.rs` · `play_break_sound.rs` | Rachaduras, geometria e luz da face | Parcial | `engine.ts` · `terrain.ts` |
| 88 | `play_break_sound.rs` · `should_cause_block_break_reset.rs` · `client_break_progress.rs` | Som, troca de alvo e progresso pela rede | Parcial | `engine.ts` · `mining.ts` |
| 89 | `client_break_progress.rs` · `CrackProbe` | Som, troca de alvo e progresso pela rede | Parcial | `engine.ts` · `mining.ts` |
| 90 | `client_break_progress.rs` · `crafting.rs` | Entrada da bancada, ingredientes e desenho | Adaptado | `patterns.ts` · `craft-grid.tsx` |
| 91 | `crafting.rs` · `Placement` | Entrada da bancada, ingredientes e desenho | Adaptado | `patterns.ts` · `craft-grid.tsx` |
| 92 | `crafting.rs` · `assembly_components` | Entrada da bancada, ingredientes e desenho | Adaptado | `patterns.ts` · `craft-grid.tsx` |
| 93 | `crafting.rs` · `ingredients` | Entrada da bancada, ingredientes e desenho | Adaptado | `patterns.ts` · `craft-grid.tsx` |
| 94 | `crafting.rs` · `result` | Entrada da bancada, ingredientes e desenho | Adaptado | `patterns.ts` · `craft-grid.tsx` |
| 95 | `crafting.rs` · `book_displays` | Entrada da bancada, ingredientes e desenho | Adaptado | `patterns.ts` · `craft-grid.tsx` |
| 96 | `crafting.rs` · `warn_unknown_recipe_items` | Entrada da bancada, ingredientes e desenho | Adaptado | `patterns.ts` · `craft-grid.tsx` |
| 97 | `crafting.rs` · `of_rect` | Entrada da bancada, ingredientes e desenho | Adaptado | `patterns.ts` · `craft-grid.tsx` |
| 98 | `crafting.rs` · `facts` | Combinações especiais, mapas e bandeiras | Parcial | `patterns.ts` |
| 99 | `crafting.rs` | Combinações especiais, mapas e bandeiras | Parcial | `patterns.ts` |
| 100 | `crafting.rs` · `assemble` | Combinações especiais, mapas e bandeiras | Parcial | `patterns.ts` |
| 101 | `crafting.rs` | Combinações especiais, mapas e bandeiras | Parcial | `patterns.ts` |
| 102 | `crafting.rs` | Combinações especiais, mapas e bandeiras | Parcial | `patterns.ts` |
| 103 | `crafting.rs` · `Cooking` | Cozimento, fontes de receitas e cache | Parcial | `works.ts` · `gear.ts` |
| 104 | `crafting.rs` · `transmute_material_bounds` | Cozimento, fontes de receitas e cache | Parcial | `works.ts` · `gear.ts` |
| 105 | `crafting.rs` · `kind` | Cozimento, fontes de receitas e cache | Parcial | `works.ts` · `gear.ts` |
| 106 | `crafting.rs` · `load_or_empty` | Cozimento, fontes de receitas e cache | Parcial | `works.ts` · `gear.ts` |
| 107 | `crafting.rs` · `answers` | Cozimento, fontes de receitas e cache | Parcial | `works.ts` · `gear.ts` |
| 108 | `crafting.rs` · `empty` | Cozimento, fontes de receitas e cache | Parcial | `works.ts` · `gear.ts` |
| 109 | `crafting.rs` · `here` | Cozimento, fontes de receitas e cache | Parcial | `works.ts` · `gear.ts` |
| 110 | `crafting.rs` | Reconhecimento do desenho, resultado e experiência | Adaptado | `patterns.ts` · `works.ts` |
| 111 | `crafting.rs` | Reconhecimento do desenho, resultado e experiência | Adaptado | `patterns.ts` · `works.ts` |
| 112 | `crafting.rs` · `craft` | Reconhecimento do desenho, resultado e experiência | Adaptado | `patterns.ts` · `works.ts` |
| 113 | `crafting.rs` · `assemble_if_matches` | Reconhecimento do desenho, resultado e experiência | Adaptado | `patterns.ts` · `works.ts` |
| 114 | `crafting.rs` · `cooking_experience` | Reconhecimento do desenho, resultado e experiência | Adaptado | `patterns.ts` · `works.ts` |
| 115 | `crafting.rs` · `a_recipe_type_without_a_namespace_is_vanillas` | Leitura e validação de receitas externas | Externo | `patterns.ts` |
| 116 | `crafting.rs` · `result_count_is_bounded_like_vanilla` | Leitura e validação de receitas externas | Externo | `patterns.ts` |
| 117 | `crafting.rs` | Leitura e validação de receitas externas | Externo | `patterns.ts` |
| 118 | `crafting.rs` | Leitura e validação de receitas externas | Externo | `patterns.ts` |
| 119 | `crafting.rs` · `brewing_recipes_carry_a_typed_rule` | Leitura e validação de receitas externas | Externo | `patterns.ts` |
| 120 | `crafting.rs` | Leitura e validação de receitas externas | Externo | `patterns.ts` |
| 121 | `crafting.rs` · `nested_shapes_test_each_child_their_own_way` | Leitura e validação de receitas externas | Externo | `patterns.ts` |
| 122 | `crafting.rs` · `ingredient` | Formatos, testes de receitas e devolução de recipiente | Parcial | `patterns.test.ts` · `kit.test.ts` |
| 123 | `crafting.rs` | Formatos, testes de receitas e devolução de recipiente | Parcial | `patterns.test.ts` · `kit.test.ts` |
| 124 | `crafting.rs` · `a_recipe_result_can_be_a_bare_item_id` | Formatos, testes de receitas e devolução de recipiente | Parcial | `patterns.test.ts` · `kit.test.ts` |
| 125 | `crafting.rs` · `load_conditions_gate_recipes` | Formatos, testes de receitas e devolução de recipiente | Parcial | `patterns.test.ts` · `kit.test.ts` |
| 126 | `crafting.rs` · `cook_finds_the_first_recipe_the_scan_finds` | Formatos, testes de receitas e devolução de recipiente | Parcial | `patterns.test.ts` · `kit.test.ts` |
| 127 | `crafting.rs` · `shield_decoration_replaces_component_removals` | Formatos, testes de receitas e devolução de recipiente | Parcial | `patterns.test.ts` · `kit.test.ts` |
| 128 | `crafting.rs` · `crafting_remainder_tests` | Formatos, testes de receitas e devolução de recipiente | Parcial | `patterns.test.ts` · `kit.test.ts` |
| 129 | `crafting.rs` · `enchant.rs` | Formatos, testes de receitas e devolução de recipiente | Parcial | `patterns.test.ts` · `kit.test.ts` |
| 130 | `enchant.rs` · `DamageValueEffect` | Encantamentos e registro de efeitos por item | Parcial | `gear.ts` · `kit.ts` |
| 131 | `enchant.rs` · `calculate` | Encantamentos e registro de efeitos por item | Parcial | `gear.ts` · `kit.ts` |
| 132 | `enchant.rs` · `Enchantments` | Encantamentos e registro de efeitos por item | Parcial | `gear.ts` · `kit.ts` |
| 133 | `enchant.rs` · `parse_provider` | Encantamentos e registro de efeitos por item | Parcial | `gear.ts` · `kit.ts` |
| 134 | `enchant.rs` · `bind_damage_catalog` | Encantamentos e registro de efeitos por item | Parcial | `gear.ts` · `kit.ts` |
| 135 | `enchant.rs` · `with_entries` | Encantamentos e registro de efeitos por item | Parcial | `gear.ts` · `kit.ts` |
| 136 | `enchant.rs` · `ignite_seconds` | Encantamentos e registro de efeitos por item | Parcial | `gear.ts` · `kit.ts` |
| 137 | `enchant.rs` · `full_name` | Seleção, custo, nível e limites | Adaptado | `works.ts` · `bag-ui.tsx` |
| 138 | `enchant.rs` · `enchantment_cost` | Seleção, custo, nível e limites | Adaptado | `works.ts` · `bag-ui.tsx` |
| 139 | `enchant.rs` · `enchant_from_provider` | Seleção, custo, nível e limites | Adaptado | `works.ts` · `bag-ui.tsx` |
| 140 | `enchant.rs` · `modify_value` | Seleção, custo, nível e limites | Adaptado | `works.ts` · `bag-ui.tsx` |
| 141 | `enchant.rs` · `apply_filtered_value` | Seleção, custo, nível e limites | Adaptado | `works.ts` · `bag-ui.tsx` |
| 142 | `enchant.rs` · `modify_damage` | Atributos, condições e cálculo de dano | Parcial | `gear.ts` · `combat.ts` |
| 143 | `enchant.rs` · `modifier_rows` | Atributos, condições e cálculo de dano | Parcial | `gear.ts` · `combat.ts` |
| 144 | `enchant.rs` · `asks_context` | Atributos, condições e cálculo de dano | Parcial | `gear.ts` · `combat.ts` |
| 145 | `enchant.rs` · `location_holder_set` | Atributos, condições e cálculo de dano | Parcial | `gear.ts` · `combat.ts` |
| 146 | `enchant.rs` · `next_int` | Atributos, condições e cálculo de dano | Parcial | `gear.ts` · `combat.ts` |
| 147 | `enchant.rs` | Efeitos personalizados e predicados externos | Externo | `kit.ts` |
| 148 | `enchant.rs` · `ammo_use_is_evaluated_as_an_int_amount` | Efeitos personalizados e predicados externos | Externo | `kit.ts` |
| 149 | `enchant.rs` · `parse_entry_retains_description_component` | Efeitos personalizados e predicados externos | Externo | `kit.ts` |
| 150 | `enchant.rs` · `legacy_value_types_remain_noops` | Efeitos personalizados e predicados externos | Externo | `kit.ts` |
| 151 | `enchant.rs` | Efeitos personalizados e predicados externos | Externo | `kit.ts` |
| 152 | `enchant.rs` · `mod_namespace_definitions_join_catalog` | Efeitos personalizados e predicados externos | Externo | `kit.ts` |
| 153 | `enchant.rs` | Efeitos personalizados e predicados externos | Externo | `kit.ts` |
| 154 | `enchant.rs` · `sample` | Efeitos personalizados e predicados externos | Externo | `kit.ts` |
| 155 | `enchant.rs` · `sample_items` | Exclusividade, nomes, custos e níveis de encanto | Parcial | `gear.ts` · `kit.ts` · `works.ts` |
| 156 | `enchant.rs` · `selection_respects_costs_and_exclusivity` | Exclusividade, nomes, custos e níveis de encanto | Parcial | `gear.ts` · `kit.ts` · `works.ts` |
| 157 | `enchant.rs` · `value_effects_and_requirements` | Exclusividade, nomes, custos e níveis de encanto | Parcial | `gear.ts` · `kit.ts` · `works.ts` |
| 158 | `enchant.rs` · `entity_filtered_effects_fire_at_their_origin` | Exclusividade, nomes, custos e níveis de encanto | Parcial | `gear.ts` · `kit.ts` · `works.ts` |
| 159 | `enchant.rs` · `synced_entries_name_themselves` | Exclusividade, nomes, custos e níveis de encanto | Parcial | `gear.ts` · `kit.ts` · `works.ts` |
| 160 | `enchant.rs` · `registry` | Exclusividade, nomes, custos e níveis de encanto | Parcial | `gear.ts` · `kit.ts` · `works.ts` |
| 161 | `enchant.rs` · `blocks.rs` | Duração da ignição e transição para blocos | Parcial | `combat.ts` · `blocks.ts` |
| 162 | `blocks.rs` · `snapshot` | Propriedades, forma, fluido e contato de blocos | Parcial | `blocks.ts` · `thermal.ts` |
| 163 | `blocks.rs` · `map_color_rgba` | Propriedades, forma, fluido e contato de blocos | Parcial | `blocks.ts` · `thermal.ts` |
| 164 | `blocks.rs` · `from_entry` | Propriedades, forma, fluido e contato de blocos | Parcial | `blocks.ts` · `thermal.ts` |
| 165 | `blocks.rs` · `load_snapshot` | Dados de blocos, leitura, som e líquidos | Parcial | `world.ts` · `flow.ts` · `thermal.ts` |
| 166 | `blocks.rs` | Dados de blocos, leitura, som e líquidos | Parcial | `world.ts` · `flow.ts` · `thermal.ts` |
| 167 | `blocks.rs` | Dados de blocos, leitura, som e líquidos | Parcial | `world.ts` · `flow.ts` · `thermal.ts` |
| 168 | `blocks.rs` · `contacts` | Dados de blocos, leitura, som e líquidos | Parcial | `world.ts` · `flow.ts` · `thermal.ts` |
| 169 | `blocks.rs` · `contact_table` | Dados de blocos, leitura, som e líquidos | Parcial | `world.ts` · `flow.ts` · `thermal.ts` |
| 170 | `blocks.rs` · `core_sky.rs` | Iluminação solar, crepúsculo, Lua e estrelas | Adaptado | `atmosphere.ts` · `sky-clock.ts` |
| 171 | `core_sky.rs` · `SunriseVertex` | Iluminação solar, crepúsculo, Lua e estrelas | Adaptado | `atmosphere.ts` · `sky-clock.ts` |
| 172 | `core_sky.rs` | Iluminação solar, crepúsculo, Lua e estrelas | Adaptado | `atmosphere.ts` · `sky-clock.ts` |
| 173 | `core_sky.rs` · `draw` | Iluminação solar, crepúsculo, Lua e estrelas | Adaptado | `atmosphere.ts` · `sky-clock.ts` |
| 174 | `core_sky.rs` · `draws_sunrise` | Iluminação solar, crepúsculo, Lua e estrelas | Adaptado | `atmosphere.ts` · `sky-clock.ts` |
| 175 | `core_sky.rs` · `resources` | Iluminação solar, crepúsculo, Lua e estrelas | Adaptado | `atmosphere.ts` · `sky-clock.ts` |
| 176 | `core_sky.rs` · `end_sky.rs` | Céu alternativo e integração ao renderizador | Adaptado | `atmosphere.ts` |
| 177 | `end_sky.rs` · `celestial_sky.rs` | Céu alternativo e integração ao renderizador | Adaptado | `atmosphere.ts` |
| 178 | `celestial_sky.rs` · `spawn_rules.rs` | Regras de nascimento por piso, espaço e luz | Adaptado | `mob-habitat.ts` |
| 179 | `spawn_rules.rs` · `raw_brightness` | Regras de nascimento por piso, espaço e luz | Adaptado | `mob-habitat.ts` |
| 180 | `spawn_rules.rs` · `immune_tag` | Regras de nascimento por piso, espaço e luz | Adaptado | `mob-habitat.ts` |
| 181 | `spawn_rules.rs` · `is_dark_enough` | Regras de nascimento por piso, espaço e luz | Adaptado | `mob-habitat.ts` |
| 182 | `spawn_rules.rs` · `mod_predicate` | Horário, bioma, espécie e margem alagada | Adaptado | `mob-habitat.ts` · `horde.ts` |
| 183 | `spawn_rules.rs` | Horário, bioma, espécie e margem alagada | Adaptado | `mob-habitat.ts` · `horde.ts` |
| 184 | `spawn_rules.rs` · `slime_rules` | Horário, bioma, espécie e margem alagada | Adaptado | `mob-habitat.ts` · `horde.ts` |
| 185 | `spawn_rules.rs` · `sky_darken` | Horário, bioma, espécie e margem alagada | Adaptado | `mob-habitat.ts` · `horde.ts` |
| 186 | `spawn_rules.rs` · `light_draw_tests` | Testes de ambiente, invocação e grupos | Adaptado | `mob-habitat.test.ts` |
| 187 | `spawn_rules.rs` · `type` | Testes de ambiente, invocação e grupos | Adaptado | `mob-habitat.test.ts` |
| 188 | `spawn_rules.rs` · `check` | Testes de ambiente, invocação e grupos | Adaptado | `mob-habitat.test.ts` |
| 189 | `spawn_rules.rs` · `a_dark_rule_needs_the_dark_a_monster_needs` | Testes de ambiente, invocação e grupos | Adaptado | `mob-habitat.test.ts` |
| 190 | `spawn_rules.rs` | Testes de ambiente, invocação e grupos | Adaptado | `mob-habitat.test.ts` |
| 191 | `spawn_rules.rs` · `monster_brain.rs` | Memória, seleção de alvo e percepção | Adaptado | `monster-mind.ts` · `horde.ts` |
| 192 | `monster_brain.rs` · `Sensor` | Memória, seleção de alvo e percepção | Adaptado | `monster-mind.ts` · `horde.ts` |
| 193 | `monster_brain.rs` · `update_activity` | Memória, seleção de alvo e percepção | Adaptado | `monster-mind.ts` · `horde.ts` |
| 194 | `monster_brain.rs` · `sense_living` | Memória, seleção de alvo e percepção | Adaptado | `monster-mind.ts` · `horde.ts` |
| 195 | `monster_brain.rs` · `find_closest` | Memória, seleção de alvo e percepção | Adaptado | `monster-mind.ts` · `horde.ts` |
| 196 | `monster_brain.rs` · `RunOne` | Memória, seleção de alvo e percepção | Adaptado | `monster-mind.ts` · `horde.ts` |
| 197 | `monster_brain.rs` | Deslocamento e perseguição com obstáculos | Adaptado | `monster-mind.ts` · `horde.ts` |
| 198 | `monster_brain.rs` | Deslocamento e perseguição com obstáculos | Adaptado | `monster-mind.ts` · `horde.ts` |
| 199 | `monster_brain.rs` | Deslocamento e perseguição com obstáculos | Adaptado | `monster-mind.ts` · `horde.ts` |
| 200 | `monster_brain.rs` · `tick_or_stop` | Deslocamento e perseguição com obstáculos | Adaptado | `monster-mind.ts` · `horde.ts` |
| 201 | `monster_brain.rs` · `do_stop` | Deslocamento e perseguição com obstáculos | Adaptado | `monster-mind.ts` · `horde.ts` |
| 202 | `monster_brain.rs` · `breeze_sound` | Comportamentos especiais e reação ao olhar | Adaptado | `monster-mind.ts` · `horde.ts` |
| 203 | `monster_brain.rs` · `shoot_tick` | Comportamentos especiais e reação ao olhar | Adaptado | `monster-mind.ts` · `horde.ts` |
| 204 | `monster_brain.rs` · `long_jump_tick` | Comportamentos especiais e reação ao olhar | Adaptado | `monster-mind.ts` · `horde.ts` |
| 205 | `monster_brain.rs` · `breeze_packages` | Comportamentos especiais e reação ao olhar | Adaptado | `monster-mind.ts` · `horde.ts` |
| 206 | `monster_brain.rs` · `nether_portal.rs` | Inspeção de IA e início das travessias | Parcial | `monster-mind.ts` · `portals.ts` |
| 207 | `nether_portal.rs` · `respawn_attributes` | Destino do portal e transferência entre regiões | Adaptado | `portals.ts` · `engine.ts` |
| 208 | `nether_portal.rs` · `Arrival` | Destino do portal e transferência entre regiões | Adaptado | `portals.ts` · `engine.ts` |
| 209 | `nether_portal.rs` · `doubles` | Destino do portal e transferência entre regiões | Adaptado | `portals.ts` · `engine.ts` |
| 210 | `nether_portal.rs` · `departure_tag` | Destino do portal e transferência entre regiões | Adaptado | `portals.ts` · `engine.ts` |
| 211 | `nether_portal.rs` · `exit_rectangle_chunks` | Destino do portal e transferência entre regiões | Adaptado | `portals.ts` · `engine.ts` |
| 212 | `nether_portal.rs` · `may_enter` | Destino do portal e transferência entre regiões | Adaptado | `portals.ts` · `engine.ts` |
| 213 | `nether_portal.rs` · `entity_plan` | Destino do portal e transferência entre regiões | Adaptado | `portals.ts` · `engine.ts` |
| 214 | `nether_portal.rs` · `point` | Destino do portal e transferência entre regiões | Adaptado | `portals.ts` · `engine.ts` |
| 215 | `nether_portal.rs` · `point` | Destino do portal e transferência entre regiões | Adaptado | `portals.ts` · `engine.ts` |
| 216 | `nether_portal.rs` · `in_portal_transition` | Entidades, recarga e tempo dentro do vão | Adaptado | `portals.ts` · `combat.ts` |
| 217 | `nether_portal.rs` · `handle_vehicle_portals` | Entidades, recarga e tempo dentro do vão | Adaptado | `portals.ts` · `combat.ts` |
| 218 | `nether_portal.rs` · `restore_portal_cooldown` | Entidades, recarga e tempo dentro do vão | Adaptado | `portals.ts` · `combat.ts` |
| 219 | `nether_portal.rs` · `restart_portal_cooldown` | Entidades, recarga e tempo dentro do vão | Adaptado | `portals.ts` · `combat.ts` |
| 220 | `nether_portal.rs` · `mob_portal_eligible` | Entidades, recarga e tempo dentro do vão | Adaptado | `portals.ts` · `combat.ts` |
| 221 | `nether_portal.rs` · `find_portals` | Entidades, recarga e tempo dentro do vão | Adaptado | `portals.ts` · `combat.ts` |
| 222 | `nether_portal.rs` · `swept_portal` | Entidades, recarga e tempo dentro do vão | Adaptado | `portals.ts` · `combat.ts` |
| 223 | `nether_portal.rs` · `level_may_hold_portal` | Entidades, recarga e tempo dentro do vão | Adaptado | `portals.ts` · `combat.ts` |
| 224 | `nether_portal.rs` · `List` | Casos de chegada, salvamento e cancelamento | Adaptado | `portals.ts` · `portals.test.ts` |
| 225 | `nether_portal.rs` · `send_through_portal` | Casos de chegada, salvamento e cancelamento | Adaptado | `portals.ts` · `portals.test.ts` |
| 226 | `nether_portal.rs` · `claim_arrival` | Casos de chegada, salvamento e cancelamento | Adaptado | `portals.ts` · `portals.test.ts` |
| 227 | `nether_portal.rs` · `arrival_chunks` | Casos de chegada, salvamento e cancelamento | Adaptado | `portals.ts` · `portals.test.ts` |
| 228 | `nether_portal.rs` | Casos de chegada, salvamento e cancelamento | Adaptado | `portals.ts` · `portals.test.ts` |
| 229 | `nether_portal.rs` · `spawn_teleported_entity` | Casos de chegada, salvamento e cancelamento | Adaptado | `portals.ts` · `portals.test.ts` |
| 230 | `nether_portal.rs` · `arrivals_path` | Casos de chegada, salvamento e cancelamento | Adaptado | `portals.ts` · `portals.test.ts` |
| 231 | `nether_portal.rs` · `place_saved_arrivals` | Casos de chegada, salvamento e cancelamento | Adaptado | `portals.ts` · `portals.test.ts` |
| 232 | `nether_portal.rs` · `arrivals_saved_here` | Casos de chegada, salvamento e cancelamento | Adaptado | `portals.ts` · `portals.test.ts` |
| 233 | `nether_portal.rs` · `has_portal_arrivals` | Casos de chegada, salvamento e cancelamento | Adaptado | `portals.ts` · `portals.test.ts` |
| 234 | `nether_portal.rs` · `Gate` | Passageiros, veículos, restrições e casos de teste | Parcial | `portals.test.ts` |
| 235 | `nether_portal.rs` · `with_gate` | Passageiros, veículos, restrições e casos de teste | Parcial | `portals.test.ts` |
| 236 | `nether_portal.rs` · `resolved_arrival_keeps_source_cooldown` | Passageiros, veículos, restrições e casos de teste | Parcial | `portals.test.ts` |
| 237 | `nether_portal.rs` · `discarded_item_does_not_travel` | Passageiros, veículos, restrições e casos de teste | Parcial | `portals.test.ts` |
| 238 | `nether_portal.rs` | Passageiros, veículos, restrições e casos de teste | Parcial | `portals.test.ts` |
| 239 | `nether_portal.rs` | Passageiros, veículos, restrições e casos de teste | Parcial | `portals.test.ts` |
| 240 | `nether_portal.rs` | Passageiros, veículos, restrições e casos de teste | Parcial | `portals.test.ts` |
| 241 | `nether_portal.rs` | Passageiros, veículos, restrições e casos de teste | Parcial | `portals.test.ts` |
| 242 | `nether_portal.rs` · `cooldown_tests` | Passageiros, veículos, restrições e casos de teste | Parcial | `portals.test.ts` |
| 243 | `nether_portal.rs` · `try_light_portal` | Passageiros, veículos, restrições e casos de teste | Parcial | `portals.test.ts` |
| 244 | `nether_portal.rs` · `items.rs` | Fim dos casos de portais e anexo de itens | Parcial | `portals.test.ts` · `gear.ts` |
| 245 | `items.rs` · `mining.rs` | Anexo de pilhas e cálculo da velocidade de quebra | Adaptado | `mining.ts` · `gear.ts` |
| 246 | `mining.rs` · `crafting.rs` | Anexo de pilhas e cálculo da velocidade de quebra | Adaptado | `mining.ts` · `gear.ts` |
| 247 | `crafting.rs` · `Special` | Anexo de receitas especiais e cozimento | Parcial | `patterns.ts` · `works.ts` |
| 248 | `crafting.rs` · `place.rs` | Registro de receitas, face e contexto de construção | Parcial | `block-target.ts` · `world.ts` |
| 249 | `place.rs` · `classes.rs` · `update.rs` | Prévia e posição de colocação por classe de bloco | Adaptado | `block-target.ts` · `world.ts` |
| 250 | `update.rs` · `tick.rs` · `dimension_type.rs` | Vizinhos, atualização dos blocos e dimensão | Parcial | `engine.ts` · `world.ts` |
| 251 | `dimension_type.rs` · `VANILLA_TYPES` | Dimensão, ciclo de luz e hostilidade | Parcial | `sky-clock.ts` · `mob-habitat.ts` |
| 252 | `dimension_type.rs` · `hostile.rs` · `brain.rs` | Memória de combate, percepção e seleção de criaturas | Parcial | `horde.ts` · `monster-mind.ts` |
| 253 | `brain.rs` · `combat.rs` | Memória de combate, percepção e seleção de criaturas | Parcial | `horde.ts` · `monster-mind.ts` |
| 254 | `combat.rs` · `spawn_rules.rs` | Memória de combate, percepção e seleção de criaturas | Parcial | `horde.ts` · `monster-mind.ts` |
| 255 | `spawn_rules.rs` · `spawn_selection.rs` · `mob_spawning.rs` · `portal.rs` | Limite de criaturas no servidor e abertura de portais | Parcial | `horde.ts` · `portals.ts` |
| 256 | `portal.rs` · `step` | Geometria da moldura e intervalos de travessia | Adaptado | `portals.ts` |
| 257 | `portal.rs` · `nether_portal.rs` | Geometria da moldura e intervalos de travessia | Adaptado | `portals.ts` |
| 258 | `nether_portal.rs` · `put_portal_cooldown` | Geometria da moldura e intervalos de travessia | Adaptado | `portals.ts` |
| 259 | `nether_portal.rs` · `portal_travel.rs` | Posição relativa, busca e geração do par | Parcial | `portals.ts` |
| 260 | `portal_travel.rs` · `portal_can_replace` | Posição relativa, busca e geração do par | Parcial | `portals.ts` |
| 261 | `portal_travel.rs` · `end.rs` | Construção do portal e chegada especial | Parcial | `portals.ts` · `engine.ts` |
| 262 | `end.rs` · `potent_sulfur.rs` | Destino especial e início do sistema de enxofre | Parcial | `portals.ts` · `geysers.ts` |
