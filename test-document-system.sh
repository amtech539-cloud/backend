#!/bin/bash

# Test Script for Document Upload System
# This script tests the enhanced document upload and verification APIs

echo "🧪 Testing Document Upload & Verification System"
echo "================================================"

BASE_URL="http://localhost:3001"

echo ""
echo "1. Testing Simple Document Upload..."

# Create a test document (dummy PDF content)
echo "%PDF-1.4 Test Document" > test-document.pdf

# Upload a test document
curl -X POST "$BASE_URL/documents/upload-simple" \
  -F "file=@test-document.pdf" \
  -F "documentType=PAN_CARD" \
  -F "bidderEmail=john.doe@example.com" \
  -F "bidderName=John Doe" \
  -w "\nHTTP Status: %{http_code}\n"

echo ""
echo "2. Getting all documents for admin..."

curl -X GET "$BASE_URL/documents/all-for-admin" \
  -H "Content-Type: application/json" \
  -w "\nHTTP Status: %{http_code}\n"

echo ""
echo "3. Getting pending documents..."

curl -X GET "$BASE_URL/documents/pending" \
  -H "Content-Type: application/json" \
  -w "\nHTTP Status: %{http_code}\n"

# Clean up test file
rm -f test-document.pdf

echo ""
echo "✅ API Tests Complete!"
echo ""
echo "📁 Check your Desktop for 'reverse-bidding-documents' folder"
echo "🔍 Open browser to http://localhost:3001/documents/pending to see pending documents"
echo ""
echo "Frontend Usage:"
echo "- Copy enhanced-document-upload.tsx to rbfrontend/app/document-upload/page.tsx"
echo "- Copy admin-document-verification.tsx to rbfrontend/app/admin/documents/page.tsx"
echo "- Access: http://localhost:3000/document-upload for bidder upload"
echo "- Access: http://localhost:3000/admin/documents for admin verification"
