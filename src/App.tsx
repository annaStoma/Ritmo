import { Navigate, Route, Routes, useParams } from 'react-router';
import { Layout } from './components/Layout';
import { GoalPage } from './pages/goal/GoalPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { TasksPage } from './pages/tasks/TasksPage';
import { WeekPage } from './pages/week/WeekPage';

/** Ссылки, сохранённые до того, как сроки убрали. */
function OldGoalLink() {
  const { goalId = '' } = useParams();
  return <Navigate replace to={`/tasks/${goalId}`} />;
}

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<TasksPage />} />
        <Route path="tasks/:goalId" element={<GoalPage />} />
        <Route path="periods/:periodId" element={<Navigate replace to="/" />} />
        <Route path="periods/:periodId/goals/:goalId" element={<OldGoalLink />} />
        <Route path="week" element={<WeekPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
