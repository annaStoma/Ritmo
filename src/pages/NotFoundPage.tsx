import { Link } from 'react-router';
import { PageTitle } from '../components/PageTitle';
import styles from './NotFoundPage.module.scss';

export function NotFoundPage({ title = 'Страница не найдена' }: { title?: string }) {
  return (
    <>
      <PageTitle text={title} />
      <h1>{title}</h1>
      <Link to="/" className={styles.link}>
        Вернуться к периодам
      </Link>
    </>
  );
}
