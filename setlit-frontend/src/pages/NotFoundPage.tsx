import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../components/common/Icon';

export const NotFoundPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <section className="card" style={{ maxWidth: 520, margin: '40px auto' }}>
      <div className="empty-state" style={{ padding: '44px 20px' }}>
        <div className="empty-state-icon">
          <Icon name="alert" />
        </div>
        <h3>Page not found</h3>
        <p>
          We couldn’t find that page. Double-check the web address or head back to Overview.
        </p>
        <button
          type="button"
          className="button button-primary"
          onClick={() => navigate('/overview')}
        >
          Back to Overview
        </button>
      </div>
    </section>
  );
};
