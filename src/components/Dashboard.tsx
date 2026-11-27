import React from 'react';
import { ShoppingCart, Clock, ShoppingBag, TrendingUp, Package, Users, FileText } from 'lucide-react';
import { type Screen } from '../App';
import { useLanguage } from '../i18n/LanguageContext';

interface DashboardProps {
  onNavigate: (screen: Screen) => void;
}

const Dashboard: React.FC<DashboardProps> = ({ onNavigate }) => {
  const { t } = useLanguage();
  const devicePermission = localStorage.getItem('device_permission') || 'admin';
  const isViewer = devicePermission === 'view';

  return (
    <div className="dashboard">
      <div className="card-grid">
        <div className="dashboard-card" onClick={() => onNavigate('sales-lots')}>
          <ShoppingCart size={48} className="card-icon" />
          <h3>{t('salesAccount')}</h3>
        </div>
        
        <div className="dashboard-card" onClick={() => onNavigate('due-category')}>
          <Clock size={48} className="card-icon" />
          <h3>{t('dueAccount')}</h3>
        </div>

        <div 
          className="dashboard-card" 
          onClick={() => onNavigate('reseller-password')}
        >
          <Users size={48} className="card-icon" />
          <h3>{t('resellerAccount')}</h3>
        </div>
        
        {!isViewer && (
          <div 
            className="dashboard-card" 
            onClick={() => onNavigate('investor-password')}
          >
            <TrendingUp size={48} className="card-icon" />
            <h3>{t('investorAccount')}</h3>
          </div>
        )}
        
        {!isViewer && (
          <div 
            className="dashboard-card" 
            onClick={() => onNavigate('password')}
          >
            <ShoppingBag size={48} className="card-icon" />
            <h3>{t('purchaseAccount')}</h3>
          </div>
        )}

        <div className="dashboard-card" onClick={() => onNavigate('stock')}>
          <Package size={48} className="card-icon" />
          <h3>{t('stockAccount')}</h3>
        </div>

        <div className="dashboard-card" onClick={() => onNavigate('note-list')}>
          <FileText size={48} className="card-icon" />
          <h3>{t('noteAccount') || 'নোট'}</h3>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
