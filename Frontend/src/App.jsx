import { Routes, Route } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import CreatePrizeDrawPage from './pages/CreatePrizeDrawPage';
import CreateQuestionnairePage from './pages/CreateQuestionnairePage';
import FormOverviewPage from './pages/FormOverviewPage';
import LoginPage from './pages/LoginPage';
import PrizeDrawDashboardPage from './pages/PrizeDrawDashboardPage';
import PrizeDrawEntrantsPage from './pages/PrizeDrawEntrantsPage';
import ResponsesListPage from './pages/ResponsesListPage';
import FormsListPage from './pages/FormsListPage';
import DashboardPage from './pages/DashboardPage';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/" element={<ProtectedRoute><FormsListPage /></ProtectedRoute>} />
      <Route path="/questionnaire" element={<ProtectedRoute><CreateQuestionnairePage /></ProtectedRoute>} />
      {/* Same editor, loaded with an existing form. */}
      <Route path="/questionnaire/:id/edit" element={<ProtectedRoute><CreateQuestionnairePage /></ProtectedRoute>} />
      <Route path="/prize-draw" element={<ProtectedRoute><CreatePrizeDrawPage /></ProtectedRoute>} />
      <Route path="/prize-draw/:id/edit" element={<ProtectedRoute><CreatePrizeDrawPage /></ProtectedRoute>} />
      {/* Add/import names, search, eligibility — separate from the wheel itself. */}
      <Route path="/prize-draw/:id/entrants" element={<ProtectedRoute><PrizeDrawEntrantsPage /></ProtectedRoute>} />
      {/* Where a row in My Forms goes: one screen per form. */}
      <Route path="/form/:formType/:id" element={<ProtectedRoute><FormOverviewPage /></ProtectedRoute>} />
      <Route path="/responses/:id" element={<ProtectedRoute><ResponsesListPage /></ProtectedRoute>} />
      <Route path="/dashboard/:id" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
      <Route path="/prize-dashboard/:id" element={<ProtectedRoute><PrizeDrawDashboardPage /></ProtectedRoute>} />
    </Routes>
  );
}
