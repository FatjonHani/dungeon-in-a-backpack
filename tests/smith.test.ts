import { describe, expect, it } from 'vitest';
import { createItem } from '../src/logic/items';
import { gemChoices, needsConfirm, SELL_BASE, sellPrice, smithWeapons } from '../src/logic/smith';

describe('smith works with backpack and storage', () => {
  it('lists every weapon, the one in the hand first', () => {
    const dagger = createItem('dagger'), bow = createItem('bow'), sword = createItem('sword', 'gold');
    const potion = createItem('potion'), helmet = createItem('helmet');
    const list = smithWeapons([dagger, potion, bow, helmet], [sword], bow);
    expect(list.map((o) => o.item)).toEqual([bow, dagger, sword]);
    expect(list.map((o) => o.from)).toEqual(['bag', 'bag', 'stash']);
    expect(smithWeapons([], [], undefined)).toEqual([]);
  });

  it('offers gems from both places, best first, one per kind and grade', () => {
    const sword = createItem('sword');
    const roughRuby = createItem('ruby', 'iron'), roughRuby2 = createItem('ruby', 'iron');
    const cutSapphire = createItem('sapphire', 'silver');
    const choices = gemChoices(sword, [roughRuby, createItem('potion')], [cutSapphire, roughRuby2]);
    expect(choices.map((o) => o.item)).toEqual([cutSapphire, roughRuby]);
    expect(choices.map((o) => o.from)).toEqual(['stash', 'bag']);
  });

  it('leaves out elements the weapon has and offers nothing for a full weapon', () => {
    const sword = createItem('sword');
    sword.sockets = [{ defId: 'ruby', tier: 'iron' }];
    expect(gemChoices(sword, [createItem('ruby', 'gold')], [createItem('emerald')]).map((o) => o.item.defId)).toEqual(['emerald']);
    sword.sockets.push({ defId: 'topaz', tier: 'iron' });
    expect(gemChoices(sword, [createItem('emerald')], [])).toEqual([]);
    expect(gemChoices(createItem('potion'), [createItem('emerald')], [])).toEqual([]);
  });

  it('pays more for better material, rarity and set gems', () => {
    const iron = createItem('sword', 'iron');
    expect(sellPrice(iron)).toBe(SELL_BASE.iron);
    const diamond = createItem('sword', 'diamond');
    expect(sellPrice(diamond)).toBeGreaterThan(sellPrice(createItem('sword', 'gold')));
    const legendary = createItem('sword', 'iron');
    legendary.rarity = 'legendary';
    expect(sellPrice(legendary)).toBe(SELL_BASE.iron * 4);
    const socketed = createItem('sword', 'iron');
    socketed.sockets = [{ defId: 'ruby', tier: 'silver' }];
    expect(sellPrice(socketed)).toBe(SELL_BASE.iron + 20);
    expect(sellPrice(createItem('helmet', 'silver'))).toBe(SELL_BASE.silver);
    expect(sellPrice(createItem('potion'))).toBe(0);
  });

  it('asks twice before selling something precious', () => {
    const common = createItem('axe');
    expect(needsConfirm(common)).toBe(false);
    common.rarity = 'epic';
    expect(needsConfirm(common)).toBe(true);
    const socketed = createItem('axe');
    socketed.sockets = [{ defId: 'ruby', tier: 'iron' }];
    expect(needsConfirm(socketed)).toBe(true);
  });
});
