# Bid Management API Reference

This document provides comprehensive API endpoints for the Bid Management dashboard section. These APIs are designed to provide session overview tables, summary statistics, and detailed management data for administrators.

## Base URL
```
http://localhost:3000/bid-management
```

## Endpoints

### 1. Get Bid Sessions for Management Table
**GET** `/sessions`

**Description**: Retrieves paginated list of bid sessions with management data for the admin dashboard table.

**Query Parameters**:
- `status` (string, optional): Filter by session status (PENDING, ACTIVE, COMPLETED, CANCELLED, ALL). Default: 'ALL'
- `sortBy` (string, optional): Sort field (title, basePrice, lowestBid, totalBidders, status, createdAt). Default: 'createdAt'
- `sortOrder` (string, optional): Sort direction ('asc' or 'desc'). Default: 'desc'
- `limit` (number, optional): Number of records per page. Default: 10
- `offset` (number, optional): Number of records to skip. Default: 0

**Example Request**:
```
GET /bid-management/sessions?status=ACTIVE&sortBy=basePrice&sortOrder=desc&limit=20&offset=0
```

**Example Response**:
```json
{
  "sessions": [
    {
      "id": "session-1",
      "title": "Office Supplies Procurement",
      "description": "Bulk office supplies for Q4",
      "category": "OFFICE_SUPPLIES",
      "status": "ACTIVE",
      "basePrice": 50000,
      "lowestBid": 42500,
      "totalBidders": 8,
      "totalBids": 24,
      "savingsAmount": 7500,
      "savingsPercentage": 15,
      "createdAt": "2024-01-15T10:00:00Z",
      "startTime": "2024-01-15T14:00:00Z",
      "endTime": null,
      "duration": null,
      "averageBid": 45200,
      "highestBid": 49800
    }
  ],
  "pagination": {
    "total": 45,
    "limit": 20,
    "offset": 0,
    "pages": 3,
    "currentPage": 1
  }
}
```

### 2. Get Bid Management Summary
**GET** `/summary`

**Description**: Provides summary statistics for dashboard cards.

**Example Request**:
```
GET /bid-management/summary
```

**Example Response**:
```json
{
  "totalBidders": 156,
  "completedSessions": 28,
  "totalBidValue": 2450000,
  "averageSavings": 8750,
  "averageSavingsPercentage": 18.5,
  "activeSessions": 5,
  "totalSessions": 45,
  "totalSavings": 245000
}
```

### 3. Get Bid Management Statistics
**GET** `/stats`

**Description**: Provides detailed statistics grouped by time range with status and category breakdowns.

**Query Parameters**:
- `timeRange` (string, optional): Time range filter ('30d', '90d', '1y', 'all'). Default: 'all'

**Example Request**:
```
GET /bid-management/stats?timeRange=30d
```

**Example Response**:
```json
{
  "timeRange": "30d",
  "summary": {
    "totalSessions": 12,
    "completedSessions": 8,
    "successRate": 66.67
  },
  "statusBreakdown": {
    "COMPLETED": {
      "count": 8,
      "totalValue": 450000
    },
    "ACTIVE": {
      "count": 3,
      "totalValue": 180000
    },
    "CANCELLED": {
      "count": 1,
      "totalValue": 25000
    }
  },
  "categoryBreakdown": {
    "OFFICE_SUPPLIES": {
      "count": 5,
      "totalValue": 280000,
      "totalSavings": 42000
    },
    "CONSTRUCTION": {
      "count": 4,
      "totalValue": 320000,
      "totalSavings": 64000
    }
  }
}
```

### 4. Get Session Management Details
**GET** `/sessions/:sessionId/details`

**Description**: Retrieves comprehensive details for a specific session including bidder performance and recent activity.

**Path Parameters**:
- `sessionId` (string, required): The unique session identifier

**Example Request**:
```
GET /bid-management/sessions/session-1/details
```

**Example Response**:
```json
{
  "sessionDetails": {
    "id": "session-1",
    "title": "Office Supplies Procurement",
    "description": "Bulk office supplies for Q4",
    "category": "OFFICE_SUPPLIES",
    "status": "COMPLETED",
    "basePrice": 50000,
    "lowestBid": 42500,
    "highestBid": 49800,
    "averageBid": 45200,
    "totalBidders": 8,
    "totalBids": 24,
    "savingsAmount": 7500,
    "savingsPercentage": 15,
    "createdAt": "2024-01-15T10:00:00Z",
    "startTime": "2024-01-15T14:00:00Z",
    "endTime": "2024-01-15T16:00:00Z",
    "duration": 120
  },
  "bidderPerformance": [
    {
      "id": "bidder-1",
      "name": "John Smith",
      "email": "john@company.com",
      "companyName": "ABC Supplies",
      "totalBids": 4,
      "lowestBid": 42500,
      "lastBidAt": "2024-01-15T15:45:00Z",
      "recentBids": [
        {
          "id": "bid-1",
          "amount": 42500,
          "timestamp": "2024-01-15T15:45:00Z"
        }
      ]
    }
  ],
  "recentActivity": [
    {
      "id": "bid-1",
      "bidderName": "John Smith",
      "amount": 42500,
      "timestamp": "2024-01-15T15:45:00Z"
    }
  ]
}
```

### 5. Get Bid Performance Metrics
**GET** `/performance-metrics`

**Description**: Provides performance metrics grouped by category or time period.

**Query Parameters**:
- `groupBy` (string, optional): Grouping criteria ('category', 'month'). Default: 'category'

**Example Request**:
```
GET /bid-management/performance-metrics?groupBy=category
```

**Example Response**:
```json
{
  "groupBy": "category",
  "data": {
    "OFFICE_SUPPLIES": {
      "sessions": 12,
      "totalSavings": 84000,
      "averageParticipation": 6.5,
      "totalParticipants": 78,
      "averageSavings": 7000
    },
    "CONSTRUCTION": {
      "sessions": 8,
      "totalSavings": 128000,
      "averageParticipation": 9.2,
      "totalParticipants": 74,
      "averageSavings": 16000
    }
  }
}
```

## Data Types

### BidSessionManagementData
```typescript
interface BidSessionManagementData {
  id: string;
  title: string;
  description?: string | null;
  category?: string | null;
  status: string;
  basePrice?: number | null;
  lowestBid?: number | null;
  totalBidders: number;
  totalBids: number;
  savingsAmount?: number;
  savingsPercentage?: number;
  createdAt: Date;
  startTime?: Date | null;
  endTime?: Date | null;
  duration?: number; // in minutes
  averageBid?: number | null;
  highestBid?: number | null;
}
```

### BidManagementSummary
```typescript
interface BidManagementSummary {
  totalBidders: number;
  completedSessions: number;
  totalBidValue: number;
  averageSavings: number;
  averageSavingsPercentage: number;
  activeSessions: number;
  totalSessions: number;
  totalSavings: number;
}
```

## Error Responses

### 404 Not Found
```json
{
  "statusCode": 404,
  "message": "Session not found",
  "error": "Not Found"
}
```

### 400 Bad Request
```json
{
  "statusCode": 400,
  "message": "Invalid query parameters",
  "error": "Bad Request"
}
```

## Usage Notes

1. **Pagination**: All list endpoints support pagination with `limit` and `offset` parameters
2. **Sorting**: Sessions can be sorted by multiple fields in ascending or descending order
3. **Filtering**: Sessions can be filtered by status and time ranges
4. **Calculations**: Savings amounts and percentages are calculated automatically
5. **Real-time Data**: All data reflects the current state of the database

## Integration Examples

### Frontend Table Integration
```javascript
// Fetch sessions for management table
const response = await fetch('/bid-management/sessions?status=ALL&sortBy=createdAt&sortOrder=desc&limit=20&offset=0');
const data = await response.json();

// Display in table
data.sessions.forEach(session => {
  console.log(`${session.title}: ${session.savingsPercentage}% savings`);
});
```

### Dashboard Cards Integration
```javascript
// Fetch summary for dashboard cards
const summary = await fetch('/bid-management/summary');
const summaryData = await summary.json();

// Update dashboard cards
document.getElementById('total-bidders').textContent = summaryData.totalBidders;
document.getElementById('completed-sessions').textContent = summaryData.completedSessions;
document.getElementById('total-savings').textContent = `$${summaryData.totalSavings.toLocaleString()}`;
```