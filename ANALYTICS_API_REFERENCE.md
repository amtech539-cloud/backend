# Analytics API Reference

Base URL: `http://localhost:3003`

## 📊 Analytics Endpoints

### 1. Overview Analytics
**GET** `/analytics/overview`

**Description:** Get overall system analytics overview

**Request:**
```javascript
fetch('http://localhost:3003/analytics/overview', {
  method: 'GET',
  headers: {
    'Content-Type': 'application/json',
    // Add Authorization header if needed
    // 'Authorization': 'Bearer YOUR_JWT_TOKEN'
  }
})
```

**Response:**
```json
{
  "totalSessions": 45,
  "completedSessions": 32,
  "totalBidders": 156,
  "totalBids": 892,
  "totalSavings": 125000.50,
  "averageSavings": 3906.27,
  "successRate": 71.11
}
```

---

### 2. Completed Sessions Analytics
**GET** `/analytics/sessions/completed`

**Description:** Get all completed sessions with detailed savings data

**Request:**
```javascript
fetch('http://localhost:3003/analytics/sessions/completed', {
  method: 'GET',
  headers: {
    'Content-Type': 'application/json',
  }
})
```

**Response:**
```json
{
  "sessions": [
    {
      "id": "cm123456789",
      "title": "Office Supplies Procurement",
      "description": "Bulk office supplies for Q4",
      "category": "SUPPLIES",
      "basePrice": 50000,
      "lowestBid": 42000,
      "savings": 8000,
      "savingsPercentage": 16.0,
      "bidsCount": 12,
      "uniqueBidders": 8,
      "startTime": "2025-09-01T10:00:00.000Z",
      "endTime": "2025-09-01T15:00:00.000Z",
      "status": "COMPLETED",
      "winner": {
        "id": "bidder123",
        "companyName": "Tech Solutions Ltd",
        "contactPerson": "John Doe"
      }
    }
  ],
  "totalSessions": 32,
  "totalSavings": 125000.50,
  "averageSavings": 3906.27
}
```

---

### 3. Individual Session Analytics
**GET** `/analytics/session/:id`

**Description:** Get detailed analytics for a specific session

**Request:**
```javascript
const sessionId = 'cm123456789';
fetch(`http://localhost:3003/analytics/session/${sessionId}`, {
  method: 'GET',
  headers: {
    'Content-Type': 'application/json',
  }
})
```

**Response:**
```json
{
  "session": {
    "id": "cm123456789",
    "title": "Office Supplies Procurement",
    "basePrice": 50000,
    "lowestBid": 42000,
    "savings": 8000,
    "savingsPercentage": 16.0,
    "bidsCount": 12,
    "uniqueBidders": 8,
    "status": "COMPLETED"
  },
  "bids": [
    {
      "id": "bid123",
      "amount": 42000,
      "bidder": {
        "id": "bidder123",
        "companyName": "Tech Solutions Ltd"
      },
      "createdAt": "2025-09-01T14:30:00.000Z"
    }
  ],
  "analytics": {
    "averageBid": 45500,
    "bidRange": {
      "min": 42000,
      "max": 49000
    },
    "participationRate": 66.67
  }
}
```

---

### 4. Top Bidders Analytics
**GET** `/analytics/bidders/top`

**Description:** Get top bidders by various metrics

**Query Parameters:**
- `sortBy`: `wins` | `savings` | `participation` (default: `wins`)
- `limit`: number (default: 10)

**Request:**
```javascript
const params = new URLSearchParams({
  sortBy: 'wins',
  limit: '10'
});

fetch(`http://localhost:3003/analytics/bidders/top?${params}`, {
  method: 'GET',
  headers: {
    'Content-Type': 'application/json',
  }
})
```

**Response:**
```json
{
  "topBidders": [
    {
      "id": "bidder123",
      "companyName": "Tech Solutions Ltd",
      "contactPerson": "John Doe",
      "email": "john@techsolutions.com",
      "totalWins": 8,
      "totalParticipations": 15,
      "totalSavingsGenerated": 25000.50,
      "winRate": 53.33,
      "averageSavingsPerWin": 3125.06
    }
  ],
  "sortBy": "wins",
  "limit": 10,
  "total": 156
}
```

---

### 5. Consistent Bidders Analytics
**GET** `/analytics/bidders/consistent`

**Description:** Get bidders who participate consistently

**Query Parameters:**
- `minSessions`: number (default: 3)
- `limit`: number (default: 10)

**Request:**
```javascript
const params = new URLSearchParams({
  minSessions: '5',
  limit: '15'
});

fetch(`http://localhost:3003/analytics/bidders/consistent?${params}`, {
  method: 'GET',
  headers: {
    'Content-Type': 'application/json',
  }
})
```

**Response:**
```json
{
  "consistentBidders": [
    {
      "id": "bidder456",
      "companyName": "Reliable Contractors",
      "contactPerson": "Jane Smith",
      "totalParticipations": 12,
      "totalWins": 4,
      "winRate": 33.33,
      "consistencyScore": 85.5,
      "averageTimeBetweenBids": "5 days"
    }
  ],
  "criteria": {
    "minSessions": 5,
    "limit": 15
  },
  "total": 42
}
```

---

### 6. Savings Analytics
**GET** `/analytics/savings`

**Description:** Get comprehensive savings analytics

**Query Parameters:**
- `period`: `week` | `month` | `quarter` | `year` (default: `month`)

**Request:**
```javascript
const params = new URLSearchParams({
  period: 'month'
});

fetch(`http://localhost:3003/analytics/savings?${params}`, {
  method: 'GET',
  headers: {
    'Content-Type': 'application/json',
  }
})
```

**Response:**
```json
{
  "totalSavings": 125000.50,
  "averageSavings": 3906.27,
  "savingsBreakdown": {
    "byCategory": [
      {
        "category": "SUPPLIES",
        "totalSavings": 45000.25,
        "sessionsCount": 12,
        "averageSavings": 3750.02
      }
    ],
    "byTimeRange": [
      {
        "period": "2025-09",
        "totalSavings": 32000.75,
        "sessionsCount": 8,
        "averageSavingsPercentage": 18.5
      }
    ]
  },
  "topSavingSessions": [
    {
      "id": "cm123456789",
      "title": "Office Supplies Procurement",
      "savings": 8000,
      "savingsPercentage": 16.0,
      "date": "2025-09-01"
    }
  ]
}
```

---

### 7. Overall Analytics
**GET** `/analytics/overall`

**Description:** Get comprehensive system analytics

**Request:**
```javascript
fetch('http://localhost:3003/analytics/overall', {
  method: 'GET',
  headers: {
    'Content-Type': 'application/json',
  }
})
```

**Response:**
```json
{
  "summary": {
    "totalSessions": 45,
    "completedSessions": 32,
    "activeSessions": 3,
    "totalBidders": 156,
    "activeBidders": 89,
    "totalBids": 892,
    "totalSavings": 125000.50,
    "averageSavings": 3906.27,
    "successRate": 71.11
  },
  "trends": {
    "sessionsGrowth": 15.5,
    "biddersGrowth": 22.3,
    "savingsGrowth": 18.7
  },
  "performance": {
    "averageSessionDuration": "4.5 hours",
    "averageBidsPerSession": 12.8,
    "averageBiddersPerSession": 8.2
  }
}
```

---

### 8. Monthly Trends
**GET** `/analytics/trends/monthly`

**Description:** Get monthly trends data

**Query Parameters:**
- `months`: number (default: 12)

**Request:**
```javascript
const params = new URLSearchParams({
  months: '6'
});

fetch(`http://localhost:3003/analytics/trends/monthly?${params}`, {
  method: 'GET',
  headers: {
    'Content-Type': 'application/json',
  }
})
```

**Response:**
```json
{
  "monthlyTrends": [
    {
      "month": "2025-09",
      "sessionsCount": 8,
      "completedSessions": 6,
      "totalBids": 96,
      "uniqueBidders": 24,
      "totalSavings": 32000.75,
      "averageSavingsPercentage": 18.5,
      "successRate": 75.0
    }
  ],
  "period": 6,
  "summary": {
    "totalGrowth": 15.5,
    "savingsGrowth": 18.7,
    "participationGrowth": 22.3
  }
}
```

---

### 9. Category Analytics
**GET** `/analytics/categories`

**Description:** Get analytics by category

**Request:**
```javascript
fetch('http://localhost:3003/analytics/categories', {
  method: 'GET',
  headers: {
    'Content-Type': 'application/json',
  }
})
```

**Response:**
```json
{
  "categories": [
    {
      "category": "SUPPLIES",
      "sessionsCount": 12,
      "completedSessions": 10,
      "totalSavings": 45000.25,
      "averageSavings": 4500.03,
      "averageSavingsPercentage": 16.8,
      "successRate": 83.33,
      "averageBidsPerSession": 11.2,
      "topBidder": {
        "companyName": "Tech Solutions Ltd",
        "wins": 3
      }
    }
  ],
  "totalCategories": 8,
  "mostActiveCategory": "SUPPLIES",
  "highestSavingsCategory": "CONSTRUCTION"
}
```

---

### 10. Alternative Top Bidders
**GET** `/analytics/top-bidders`

**Description:** Alternative endpoint for top bidders with extended data

**Request:**
```javascript
fetch('http://localhost:3003/analytics/top-bidders', {
  method: 'GET',
  headers: {
    'Content-Type': 'application/json',
  }
})
```

**Response:**
```json
{
  "topBidders": [
    {
      "id": "bidder123",
      "companyName": "Tech Solutions Ltd",
      "contactPerson": "John Doe",
      "totalWins": 8,
      "totalParticipations": 15,
      "winRate": 53.33,
      "totalSavingsGenerated": 25000.50,
      "averageBidAmount": 42500.75,
      "categories": ["SUPPLIES", "SERVICES"],
      "recentActivity": "2025-09-05T10:30:00.000Z"
    }
  ]
}
```

---

### 11. Session Winners
**GET** `/analytics/session/:id/winners`

**Description:** Get winners for a specific session

**Request:**
```javascript
const sessionId = 'cm123456789';
fetch(`http://localhost:3003/analytics/session/${sessionId}/winners`, {
  method: 'GET',
  headers: {
    'Content-Type': 'application/json',
  }
})
```

**Response:**
```json
{
  "session": {
    "id": "cm123456789",
    "title": "Office Supplies Procurement",
    "status": "COMPLETED"
  },
  "winner": {
    "id": "bidder123",
    "companyName": "Tech Solutions Ltd",
    "contactPerson": "John Doe",
    "winningBid": 42000,
    "savings": 8000,
    "savingsPercentage": 16.0
  },
  "runnerUps": [
    {
      "id": "bidder456",
      "companyName": "Reliable Contractors",
      "bidAmount": 43500,
      "rank": 2
    }
  ]
}
```

---

### 12. General Trends
**GET** `/analytics/trends`

**Description:** Get general trend analysis

**Request:**
```javascript
fetch('http://localhost:3003/analytics/trends', {
  method: 'GET',
  headers: {
    'Content-Type': 'application/json',
  }
})
```

**Response:**
```json
{
  "trends": {
    "sessions": {
      "current": 45,
      "previous": 39,
      "growth": 15.38,
      "trend": "increasing"
    },
    "savings": {
      "current": 125000.50,
      "previous": 108500.25,
      "growth": 15.22,
      "trend": "increasing"
    },
    "participation": {
      "current": 156,
      "previous": 134,
      "growth": 16.42,
      "trend": "increasing"
    }
  },
  "predictions": {
    "nextMonthSessions": 52,
    "nextMonthSavings": 142000.75
  }
}
```

---

## 🔧 Frontend Integration Helper

### React/Next.js Integration Example:

```javascript
// analytics.js - API service file
const API_BASE_URL = 'http://localhost:3003';

class AnalyticsAPI {
  static async getOverview() {
    const response = await fetch(`${API_BASE_URL}/analytics/overview`);
    return response.json();
  }

  static async getCompletedSessions() {
    const response = await fetch(`${API_BASE_URL}/analytics/sessions/completed`);
    return response.json();
  }

  static async getTopBidders(sortBy = 'wins', limit = 10) {
    const params = new URLSearchParams({ sortBy, limit: limit.toString() });
    const response = await fetch(`${API_BASE_URL}/analytics/bidders/top?${params}`);
    return response.json();
  }

  static async getConsistentBidders(minSessions = 3, limit = 10) {
    const params = new URLSearchParams({ 
      minSessions: minSessions.toString(), 
      limit: limit.toString() 
    });
    const response = await fetch(`${API_BASE_URL}/analytics/bidders/consistent?${params}`);
    return response.json();
  }

  static async getSavingsAnalytics(period = 'month') {
    const params = new URLSearchParams({ period });
    const response = await fetch(`${API_BASE_URL}/analytics/savings?${params}`);
    return response.json();
  }

  static async getMonthlyTrends(months = 12) {
    const params = new URLSearchParams({ months: months.toString() });
    const response = await fetch(`${API_BASE_URL}/analytics/trends/monthly?${params}`);
    return response.json();
  }

  static async getCategoryAnalytics() {
    const response = await fetch(`${API_BASE_URL}/analytics/categories`);
    return response.json();
  }

  static async getSessionAnalytics(sessionId) {
    const response = await fetch(`${API_BASE_URL}/analytics/session/${sessionId}`);
    return response.json();
  }
}

export default AnalyticsAPI;
```

### Usage Example:

```javascript
import AnalyticsAPI from './analytics';

// In your React component
const [analyticsData, setAnalyticsData] = useState({});

useEffect(() => {
  const fetchAnalytics = async () => {
    try {
      const [overview, topBidders, savings] = await Promise.all([
        AnalyticsAPI.getOverview(),
        AnalyticsAPI.getTopBidders('wins', 5),
        AnalyticsAPI.getSavingsAnalytics('month')
      ]);
      
      setAnalyticsData({
        overview,
        topBidders: topBidders.topBidders,
        savings
      });
    } catch (error) {
      console.error('Failed to fetch analytics:', error);
    }
  };

  fetchAnalytics();
}, []);
```

## 📝 Notes:

1. **Authentication**: Add JWT token in Authorization header if your endpoints require authentication
2. **Error Handling**: All endpoints return appropriate HTTP status codes
3. **CORS**: Backend is configured to accept requests from your frontend
4. **Base URL**: Update `API_BASE_URL` to match your deployment URL
5. **TypeScript**: Add proper TypeScript interfaces for better type safety

All endpoints are ready for immediate frontend integration! 🚀
