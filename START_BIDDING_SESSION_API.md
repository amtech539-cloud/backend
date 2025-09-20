# 🚀 Start Bidding Session API - Frontend Integration

## **API Endpoint**
```
POST http://localhost:3003/sessions/start
```

## **Request Headers**
```
Content-Type: application/json
```

## **Request Body (JSON)**
```json
{
  "title": "iPhone 15 Pro Max Auction",
  "description": "Brand new iPhone 15 Pro Max 256GB - Test Session",
  "category": "ELECTRONICS",
  "maxBidders": 10,
  "basePrice": 1000.0,
  "timeLimit": 3600,
  "turnTime": 30,
  "bidLimitPerUser": 5
}
```

## **Field Descriptions**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `title` | string | Yes | Title of the auction/bidding session |
| `description` | string | Yes | Detailed description of the item/service |
| `category` | string | Yes | Category (e.g., "ELECTRONICS", "SUPPLIES", "SERVICES") |
| `maxBidders` | number | Yes | Maximum number of bidders allowed |
| `basePrice` | number | Yes | Starting price for the auction (in your currency) |
| `timeLimit` | number | Yes | Total session duration in seconds (3600 = 1 hour) |
| `turnTime` | number | Yes | Time limit per bid in seconds |
| `bidLimitPerUser` | number | Yes | Maximum bids allowed per bidder |

## **Success Response (200 OK)**
```json
{
  "id": "5d018fb1-c81d-4f13-bcc4-579d1324bd9b",
  "title": "iPhone 15 Pro Max Auction",
  "description": "Brand new iPhone 15 Pro Max 256GB - Test Session",
  "category": "ELECTRONICS",
  "maxBidders": 10,
  "maxPrice": null,
  "startTime": null,
  "basePrice": 1000,
  "timeLimit": 3600,
  "turnTime": 30,
  "bidLimitPerUser": 5,
  "status": "ACTIVE",
  "totalBids": 0,
  "totalBidders": 0,
  "lowestBid": null,
  "highestBid": null,
  "averageBid": null,
  "winningBidId": null,
  "finalWinnerId": null,
  "documentVerificationRequired": false,
  "createdAt": "2025-09-08T07:29:10.549Z",
  "updatedAt": "2025-09-08T07:29:10.553Z",
  "bidderUrl": "http://localhost:3002/bidder?sessionId=5d018fb1-c81d-4f13-bcc4-579d1324bd9b"
}
```

## **Response Field Descriptions**

| Field | Type | Description |
|-------|------|-------------|
| `id` | string | Unique session ID (UUID) |
| `title` | string | Session title |
| `description` | string | Session description |
| `category` | string | Session category |
| `basePrice` | number | Starting price |
| `status` | string | Session status ("ACTIVE", "COMPLETED", "STOPPED") |
| `bidderUrl` | string | **IMPORTANT:** URL for bidders to join the session |
| `createdAt` | string | ISO timestamp when session was created |
| `totalBids` | number | Current number of bids (starts at 0) |
| `totalBidders` | number | Current number of bidders (starts at 0) |

## **Frontend Integration Example**

### **JavaScript/Fetch**
```javascript
async function startBiddingSession(sessionData) {
  try {
    const response = await fetch('http://localhost:3003/sessions/start', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(sessionData)
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const data = await response.json();
    console.log('Session created:', data);
    
    // Use the bidderUrl to redirect or show to users
    console.log('Bidder URL:', data.bidderUrl);
    
    return data;
  } catch (error) {
    console.error('Error creating session:', error);
    throw error;
  }
}

// Usage
const sessionData = {
  title: "iPhone 15 Pro Max Auction",
  description: "Brand new iPhone 15 Pro Max 256GB",
  category: "ELECTRONICS",
  maxBidders: 10,
  basePrice: 1000.0,
  timeLimit: 3600,
  turnTime: 30,
  bidLimitPerUser: 5
};

startBiddingSession(sessionData)
  .then(session => {
    // Handle success - maybe redirect to admin panel or show bidder URL
    window.location.href = session.bidderUrl; // Or display it
  })
  .catch(error => {
    // Handle error
    alert('Failed to create session');
  });
```

### **React/Next.js Example**
```javascript
import { useState } from 'react';

function CreateSessionForm() {
  const [loading, setLoading] = useState(false);
  const [session, setSession] = useState(null);

  const handleSubmit = async (formData) => {
    setLoading(true);
    try {
      const response = await fetch('http://localhost:3003/sessions/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      
      const data = await response.json();
      setSession(data);
      
      // Show success message or redirect
      alert(`Session created! Bidder URL: ${data.bidderUrl}`);
      
    } catch (error) {
      alert('Failed to create session');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      {/* Your form components here */}
      <button onClick={() => handleSubmit(formData)} disabled={loading}>
        {loading ? 'Creating...' : 'Start Auction'}
      </button>
      
      {session && (
        <div>
          <h3>Session Created!</h3>
          <p>Session ID: {session.id}</p>
          <p>Bidder URL: <a href={session.bidderUrl}>{session.bidderUrl}</a></p>
        </div>
      )}
    </div>
  );
}
```

## **Error Responses**

### **400 Bad Request**
```json
{
  "statusCode": 400,
  "message": [
    "title should not be empty",
    "basePrice must be a positive number"
  ],
  "error": "Bad Request"
}
```

### **500 Internal Server Error**
```json
{
  "statusCode": 500,
  "message": "Internal server error"
}
```

## **Important Notes for Frontend**

1. **Save the Session ID**: Store `session.id` for future API calls
2. **Use the Bidder URL**: The `bidderUrl` is what you share with bidders to join
3. **Handle Loading States**: Show loading indicators during API calls
4. **Error Handling**: Always handle potential errors gracefully
5. **Validation**: Validate form data before sending to API
6. **CORS**: Backend is configured for CORS, but ensure your frontend URL is allowed

## **Next Steps After Creating Session**
1. Display the session details to the admin
2. Share the `bidderUrl` with potential bidders
3. Monitor the session using WebSocket connections
4. Use other APIs to manage the session (end, stop, view analytics)

---

**This API creates an ACTIVE bidding session that bidders can immediately join using the provided `bidderUrl`.**
