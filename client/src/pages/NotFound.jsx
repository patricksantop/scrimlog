import { Link } from 'react-router';
import { PageContainer } from '../components/layout.jsx';
import { usePageTitle } from '../hooks.js';

export default function NotFound() {
  usePageTitle('Página não encontrada');
  return (
    <PageContainer className="not-found">
      <p className="eyebrow">ERRO 404</p>
      <h1 className="page-title">Página não encontrada</h1>
      <p className="page-lead">O endereço que você abriu não existe ou foi digitado errado.</p>
      <Link to="/" className="btn btn-primary">
        Voltar ao início
      </Link>
    </PageContainer>
  );
}
