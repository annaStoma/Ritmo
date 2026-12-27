import { useComputedColorScheme } from '@mantine/core';
import EmojiPicker from 'emoji-picker-react';
import russian from 'emoji-picker-react/data/emojis-ru';
import styles from './EmojiPanel.module.scss';

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** В русских данных названия категорий с маленькой буквы: «люди и тело» */
const EMOJI_DATA = {
  ...russian,
  categories: Object.fromEntries(
    Object.entries(russian.categories).map(([key, category]) => [
      key,
      { ...category, name: capitalize(category.name) },
    ]),
  ),
};

/** Панель выбора эмодзи. Загружается отдельно, только когда её открыли: список эмодзи большой. */
export default function EmojiPanel({ onSelect }: { onSelect: (emoji: string) => void }) {
  const theme = useComputedColorScheme('light');
  return (
    <EmojiPicker
      className={styles.panel}
      theme={theme}
      emojiData={EMOJI_DATA}
      // Эмодзи рисует сама система, картинки из интернета не нужны
      emojiStyle="native"
      previewConfig={{ showPreview: false }}
      skinTonesDisabled
      width="100%"
      height={360}
      onEmojiClick={({ emoji }) => onSelect(emoji)}
    />
  );
}
