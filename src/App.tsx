import { Route, Routes } from 'react-router';
import { Layout } from './components/Layout';
import { GoalPage } from './pages/goal/GoalPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PeriodPage } from './pages/period/PeriodPage';
import { PeriodsPage } from './pages/periods/PeriodsPage';

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<PeriodsPage />} />
        <Route path="periods/:periodId" element={<PeriodPage />} />
        <Route path="periods/:periodId/goals/:goalId" element={<GoalPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
