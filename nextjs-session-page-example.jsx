// Next.js Page Example - pages/session/[id].js
// Complete bidding session page with real-time updates

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/router';
import io from 'socket.io-client';

const BiddingSessionPage = () => {
  const router = useRouter();
  const { id: sessionId } = router.query;
  
  // State management
  const [session, setSession] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [bidder, setBidder] = useState(null);
  const [socket, setSocket] = useState(null);
  const [currentRank, setCurrentRank] = useState(null);
  const [bidForm, setBidForm] = useState({ amount: '', proposal: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Initialize socket connection
  useEffect(() => {
    if (!sessionId) return;

    const newSocket = io('http://localhost:3003');
    setSocket(newSocket);

    // Set up event listeners
    newSocket.on('rank_update', handleRankUpdate);
    newSocket.on('new_bid', handleNewBid);
    newSocket.on('session_status', handleSessionStatus);

    return () => {
      newSocket.disconnect();
    };
  }, [sessionId]);

  // Load session data
  useEffect(() => {
    if (sessionId && bidder?.id) {
      loadSessionData();
      loadLeaderboard();
      
      // Join session for real-time updates
      if (socket) {
        socket.emit('join_session', {
          sessionId,
          bidderId: bidder.id,
          bidderName: bidder.name
        });
      }
    }
  }, [sessionId, bidder?.id, socket]);

  const loadSessionData = async () => {
    try {
      const response = await fetch(
        `http://localhost:3003/sessions/${sessionId}/info?bidderId=${bidder?.id || ''}`
      );
      const data = await response.json();
      setSession(data);
      setCurrentRank(data.yourRank);
      setLoading(false);
    } catch (err) {
      setError('Failed to load session data');
      setLoading(false);
    }
  };

  const loadLeaderboard = async () => {
    try {
      const response = await fetch(`http://localhost:3003/sessions/${sessionId}/leaderboard`);
      const data = await response.json();
      setLeaderboard(data.rankings);
    } catch (err) {
      console.error('Failed to load leaderboard:', err);
    }
  };

  // Event handlers
  const handleRankUpdate = useCallback((data) => {
    if (data.bidderId === bidder?.id) {
      setCurrentRank(data.rank);
    }
  }, [bidder?.id]);

  const handleNewBid = useCallback((bidData) => {
    // Refresh leaderboard when someone places a new bid
    loadLeaderboard();
    
    // Update session data to reflect new bid count
    setSession(prev => ({
      ...prev,
      bidsCount: prev.bidsCount + 1,
      latestBid: bidData
    }));
  }, []);

  const handleSessionStatus = useCallback((statusData) => {
    setSession(prev => ({
      ...prev,
      status: statusData.status
    }));
    
    if (statusData.status === 'COMPLETED') {
      alert(`Session completed! ${statusData.winner ? `Winner: ${statusData.winner.bidderName}` : ''}`);
    }
  }, []);

  const handleBidSubmit = async (e) => {
    e.preventDefault();
    
    if (!bidForm.amount || !bidder?.id) return;
    
    try {
      const response = await fetch('http://localhost:3003/bids', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          bidderId: bidder.id,
          amount: parseFloat(bidForm.amount),
          proposal: bidForm.proposal
        })
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message);
      }

      // Clear form
      setBidForm({ amount: '', proposal: '' });
      
      // Real-time updates will be handled by WebSocket
      
    } catch (err) {
      alert(`Failed to place bid: ${err.message}`);
    }
  };

  if (loading) return <div className="loading">Loading session...</div>;
  if (error) return <div className="error">{error}</div>;
  if (!session) return <div className="error">Session not found</div>;

  return (
    <div className="bidding-session">
      <header className="session-header">
        <h1>{session.title}</h1>
        <div className="session-status">
          Status: <span className={`status ${session.status.toLowerCase()}`}>
            {session.status}
          </span>
        </div>
        
        {currentRank && (
          <div className="my-rank">
            Your Current Rank: 
            <span className="rank-badge">
              {getRankIcon(currentRank)} #{currentRank}
            </span>
          </div>
        )}
      </header>

      <div className="session-content">
        <div className="main-content">
          {/* Session Details */}
          <section className="session-info">
            <h2>Session Details</h2>
            <div className="info-grid">
              <div>Base Price: ₹{session.basePrice?.toLocaleString()}</div>
              <div>Total Bidders: {session.biddersCount}</div>
              <div>Total Bids: {session.bidsCount}</div>
              <div>Lowest Bid: {session.lowestBid ? `₹${session.lowestBid.toLocaleString()}` : 'None'}</div>
            </div>
            {session.description && (
              <p className="description">{session.description}</p>
            )}
          </section>

          {/* Bidding Form */}
          {session.status === 'ACTIVE' && bidder && (
            <section className="bidding-form">
              <h2>Place Your Bid</h2>
              <form onSubmit={handleBidSubmit}>
                <div className="form-group">
                  <label htmlFor="amount">Bid Amount (₹)</label>
                  <input
                    id="amount"
                    type="number"
                    value={bidForm.amount}
                    onChange={(e) => setBidForm(prev => ({ ...prev, amount: e.target.value }))}
                    placeholder="Enter your bid amount"
                    required
                    min="1"
                    step="1000"
                  />
                </div>
                
                <div className="form-group">
                  <label htmlFor="proposal">Proposal (Optional)</label>
                  <textarea
                    id="proposal"
                    value={bidForm.proposal}
                    onChange={(e) => setBidForm(prev => ({ ...prev, proposal: e.target.value }))}
                    placeholder="Brief description of your proposal"
                    rows="3"
                  />
                </div>
                
                <button type="submit" className="bid-submit-btn">
                  Place Bid
                </button>
              </form>
            </section>
          )}

          {/* Latest Bids */}
          <section className="recent-bids">
            <h2>Recent Bids</h2>
            <div className="bids-list">
              {session.bids?.slice(0, 10).map(bid => (
                <div key={bid.id} className="bid-item">
                  <span className="bid-amount">₹{bid.amount.toLocaleString()}</span>
                  <span className="bid-time">
                    {new Date(bid.timestamp).toLocaleTimeString()}
                  </span>
                  {bid.proposal && (
                    <span className="bid-proposal">{bid.proposal}</span>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Leaderboard Sidebar */}
        <aside className="leaderboard-sidebar">
          <h2>Live Rankings</h2>
          <div className="leaderboard">
            {leaderboard.map(entry => (
              <div 
                key={entry.bidderId} 
                className={`leaderboard-item ${entry.bidderId === bidder?.id ? 'my-entry' : ''}`}
              >
                <span className="rank">{getRankIcon(entry.rank)}</span>
                <div className="bidder-info">
                  <span className="name">{entry.bidderName}</span>
                  <span className="bid">₹{entry.lowestBid.toLocaleString()}</span>
                  <span className="total-bids">{entry.totalBids} bids</span>
                </div>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
};

// Utility functions
const getRankIcon = (rank) => {
  if (rank === 1) return '🥇';
  if (rank === 2) return '🥈';
  if (rank === 3) return '🥉';
  return `#${rank}`;
};

export default BiddingSessionPage;


/* CSS Styles - Add to your CSS file */
/*
.bidding-session {
  max-width: 1200px;
  margin: 0 auto;
  padding: 20px;
}

.session-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px 0;
  border-bottom: 2px solid #eee;
  margin-bottom: 30px;
}

.session-header h1 {
  font-size: 2.5rem;
  margin: 0;
}

.status {
  padding: 5px 10px;
  border-radius: 20px;
  text-transform: uppercase;
  font-weight: bold;
}

.status.active { background: #4CAF50; color: white; }
.status.completed { background: #FF9800; color: white; }
.status.pending { background: #2196F3; color: white; }

.my-rank {
  font-size: 1.2rem;
  font-weight: bold;
}

.rank-badge {
  padding: 5px 15px;
  background: linear-gradient(45deg, #FF6B6B, #4ECDC4);
  color: white;
  border-radius: 25px;
  margin-left: 10px;
}

.session-content {
  display: grid;
  grid-template-columns: 1fr 300px;
  gap: 30px;
}

.session-info, .bidding-form, .recent-bids {
  background: white;
  padding: 25px;
  border-radius: 10px;
  box-shadow: 0 2px 10px rgba(0,0,0,0.1);
  margin-bottom: 25px;
}

.info-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 15px;
  margin: 15px 0;
}

.form-group {
  margin-bottom: 20px;
}

.form-group label {
  display: block;
  margin-bottom: 5px;
  font-weight: bold;
}

.form-group input, .form-group textarea {
  width: 100%;
  padding: 12px;
  border: 2px solid #ddd;
  border-radius: 6px;
  font-size: 16px;
}

.bid-submit-btn {
  width: 100%;
  padding: 15px;
  background: linear-gradient(45deg, #4CAF50, #45a049);
  color: white;
  border: none;
  border-radius: 6px;
  font-size: 18px;
  font-weight: bold;
  cursor: pointer;
  transition: transform 0.2s;
}

.bid-submit-btn:hover {
  transform: translateY(-2px);
}

.leaderboard-sidebar {
  background: white;
  padding: 25px;
  border-radius: 10px;
  box-shadow: 0 2px 10px rgba(0,0,0,0.1);
  height: fit-content;
}

.leaderboard-item {
  display: flex;
  align-items: center;
  padding: 15px;
  border-bottom: 1px solid #eee;
  transition: background 0.2s;
}

.leaderboard-item:hover {
  background: #f5f5f5;
}

.leaderboard-item.my-entry {
  background: #e3f2fd;
  border-left: 4px solid #2196F3;
}

.leaderboard-item .rank {
  font-size: 1.5rem;
  margin-right: 15px;
  min-width: 40px;
}

.bidder-info {
  flex: 1;
}

.bidder-info .name {
  display: block;
  font-weight: bold;
  margin-bottom: 5px;
}

.bidder-info .bid {
  display: block;
  color: #4CAF50;
  font-size: 1.1rem;
  font-weight: bold;
}

.bidder-info .total-bids {
  display: block;
  color: #666;
  font-size: 0.9rem;
}

.bids-list {
  max-height: 400px;
  overflow-y: auto;
}

.bid-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 0;
  border-bottom: 1px solid #eee;
}

.bid-amount {
  font-weight: bold;
  color: #4CAF50;
  font-size: 1.1rem;
}

.bid-time {
  color: #666;
  font-size: 0.9rem;
}

.loading, .error {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 50vh;
  font-size: 1.2rem;
}

.error {
  color: #f44336;
}

@media (max-width: 768px) {
  .session-content {
    grid-template-columns: 1fr;
  }
  
  .session-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 15px;
  }
  
  .info-grid {
    grid-template-columns: 1fr;
  }
}
*/