import { expect, it } from 'vitest';
import { insertText } from './insertText';

it('вставляет эмодзи в конец, в середину и вместо выделенного', () => {
  expect(insertText('Спорт', '💪', null, null)).toEqual({ text: 'Спорт💪', cursor: 7 });
  expect(insertText('Спорт', '💪', 0, 0)).toEqual({ text: '💪Спорт', cursor: 2 });
  expect(insertText('Мой спорт', '💪', 0, 3)).toEqual({ text: '💪 спорт', cursor: 2 });
});
