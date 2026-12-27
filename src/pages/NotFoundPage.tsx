import { Link } from 'react-router';

export function NotFoundPage({ title = 'Страница не найдена' }: { title?: string }) {
  return (
    <>
      <h1>{title}</h1>
      <p>
        <Link to="/">Вернуться к периодам</Link>
      </p>
    </>
  );
}
