const styles = {
  confirmée: 'bg-glean text-forest',
  retirée: 'bg-ivory text-forest',
  expirée: 'bg-ivory/15 text-ivory/70',
  annulée: 'bg-ivory/15 text-ivory/70',
  'en attente': 'bg-sun text-forest',
  ouverte: 'bg-glean text-forest',
  écoulée: 'bg-ivory/15 text-ivory/70',
  validé: 'bg-glean text-forest',
  actif: 'bg-glean text-forest',
  suspendu: 'bg-sun text-forest',
  refusé: 'bg-ivory/15 text-ivory/70',
  livré: 'bg-glean text-forest',
  échec: 'bg-sun text-forest',
  envoyé: 'bg-ivory/15 text-ivory',
  reçu: 'bg-ivory text-forest',
}

export default function StatusBadge({ status }) {
  return <span className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ${styles[status] || 'bg-ivory/15'}`}>{status}</span>
}
