import assert from 'node:assert/strict';
import { test } from 'node:test';
import { showAmount, typeDigit, type Digit } from './amount';
const type = (all: string, from = '') =>
  [...all].reduce((a, k) => typeDigit(a, (k === '<' ? 'back' : k) as Digit), from);
test('number buttons build an amount people can read', () => {
  assert.equal(type('25000'), '25000');
  assert.equal(type('007'), '7');
  assert.equal(type('.5'), '0.5');
  assert.equal(type('1.2.345'), '1.23');
  assert.equal(type('12<'), '1');
  assert.equal(type('1<<'), '');
  assert.equal(type('123456789012').length, 10);
  assert.equal(typeDigit('95000', '2', true), '2');
  assert.equal(typeDigit('95000', 'back', true), '9500');
  assert.equal(typeDigit('95000', '.', true), '0.');
  assert.equal(showAmount(''), '₹0');
  assert.equal(showAmount('25000.'), '₹25,000.');
  assert.equal(showAmount('1250.50'), '₹1,250.50');
});
