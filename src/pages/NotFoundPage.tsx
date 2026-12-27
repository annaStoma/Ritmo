import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <>
      <h1>Страница не найдена</h1>
      <p>
        <Link to="/">Вернуться к периодам</Link>
      </p>
    </>
  );
}
