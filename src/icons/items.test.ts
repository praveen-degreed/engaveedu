import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_CATEGORIES } from '../data/seed';
import { categoryIcon, entryIcon } from './items';

const icon = (description: string, category = 'Other Materials') => entryIcon({ description, category });

test('every starting category has its own picture', () => {
  const all = DEFAULT_CATEGORIES.map((c) => categoryIcon(c.name));
  assert.equal(new Set(all).size, all.length);
  assert.deepEqual(
    DEFAULT_CATEGORIES.filter((c) => c.name !== 'Other Materials' && categoryIcon(c.name) === 'other'),
    [],
  );
});

test('an entry shows the item it names', () => {
  const want: Record<string, string> = {
    'River sand': 'riversand',
    'M-Sand 2 loads': 'msand',
    Msand: 'msand',
    Sand: 'sand',
    Jalli: 'jalli',
    'Jally 2 loads': 'jalli',
    'Jally and M-Sand': 'sand',
    'M-Sand and Jally': 'sand',
    'Cement and Iron rods': 'cementsteel',
    'Steel and cement ': 'cementsteel',
    'Cement 120 Bags for roof': 'cement',
    'Tile white cement': 'putty',
    Bricks: 'bricks',
    'Cement Bricks': 'block',
    'Ash Bricks': 'block',
    'Paver blocks': 'paver',
    'Steel rings': 'rings',
    'Iron ring': 'rings',
    'Steel - First floor roof': 'steel',
    'Rods for staircase': 'steel',
    'Column Work': 'column',
    'JCB for Septic Tank': 'jcb',
    'JCB + Tractor': 'tractor',
    'Motor and Wiring': 'motor',
    Wiring: 'wire',
    'Electrician roof piping': 'electric',
    Pipe: 'pipe',
    'leak proof dr fixit ': 'chemical',
    'Water solution': 'chemical',
    'Door frame': 'door',
    'Door labour and transport ': 'door',
    'Window wood work': 'wood',
    'UPVC windows': 'upvc',
    'Granite for kitchen': 'granite',
    'Modular kitchen': 'kitchen',
    'Lorry rent': 'truck',
    'Black granite': 'granite',
    'Italian marble': 'marble',
    'Hall floor tiles': 'tiles',
    'Machine for flooring': 'tiles',
    'Roof mixing labour': 'mixer',
    'Roof day food': 'food',
    'Tea and food': 'food',
    Tea: 'tea',
    'Black paint': 'paint',
    'Elevation and Structural': 'plan',
    Plastering: 'mason',
    'Front gate': 'gate',
    'Switches and sockets': 'switches',
  };
  assert.deepEqual(Object.fromEntries(Object.keys(want).map((k) => [k, icon(k)])), want);
});

test('words that name no item keep the picture of the category', () => {
  assert.equal(icon('Labour', 'Labour'), 'labour');
  assert.equal(icon('First floor walls', 'Labour'), 'labour');
  assert.equal(icon('', 'Steel'), 'steel');
  assert.equal(icon('Advance', 'My own'), 'other');
});

test('a category the user adds gets a picture from its name', () => {
  assert.equal(categoryIcon('Granite'), 'granite');
  assert.equal(categoryIcon('UPVC Windows'), 'upvc');
  assert.equal(categoryIcon('Misc'), 'other');
});
