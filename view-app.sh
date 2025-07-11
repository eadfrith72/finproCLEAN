#!/bin/bash

echo "🎯 FinPro Modern - View Application"
echo "=================================="

echo "📊 Database Status:"
docker exec finpro-modern-postgres-1 psql -U finpro -d finpro_modern -c "SELECT COUNT(*) as client_count FROM clients;" 2>/dev/null || echo "❌ Database not running"

echo ""
echo "🌐 Frontend Status:"
if curl -s http://localhost:5173 > /dev/null; then
    echo "✅ Frontend running at http://localhost:5173"
else
    echo "❌ Frontend not running"
    echo "💡 Starting frontend..."
    cd frontend && npm run dev &
    sleep 3
    echo "✅ Frontend should be starting at http://localhost:5173"
fi

echo ""
echo "🚀 Backend Status:"
if curl -s http://localhost:8000/health > /dev/null; then
    echo "✅ Backend running at http://localhost:8000"
else
    echo "❌ Backend not running - need to start manually"
fi

echo ""
echo "🎮 HOW TO SEE IT IN ACTION:"
echo "=========================="
echo ""
echo "1. 📱 FRONTEND (User Interface):"
echo "   Open: http://localhost:5173"
echo "   - Browse the client list"
echo "   - Click on a client to see details"
echo "   - View retirement planning data"
echo ""
echo "2. 📚 API DOCUMENTATION:"
echo "   Open: http://localhost:8000/docs"
echo "   - Interactive API testing"
echo "   - Try the endpoints directly"
echo ""
echo "3. 🗄️  DATABASE DATA:"
echo "   Connect to: postgresql://finpro:finpro_dev@localhost:5432/finpro_modern"
echo "   Or run: docker exec -it finpro-modern-postgres-1 psql -U finpro -d finpro_modern"
echo ""
echo "📊 SAMPLE DATA INCLUDED:"
echo "• John Smith (Software Engineer) - $182,000 annual income"
echo "• Sarah Johnson (Teacher) - $65,000 annual income"
echo "• Multiple income streams and expense categories"
echo "• Real retirement calculations"
echo ""

# Check if we can open the browser
if command -v open &> /dev/null; then
    echo "🌐 Opening browser..."
    open http://localhost:5173
else
    echo "💡 Manual step: Open http://localhost:5173 in your browser"
fi