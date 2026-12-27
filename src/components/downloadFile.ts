export function downloadJson(fileName: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  // Сразу отзывать нельзя: браузер мог ещё не начать скачивание
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
