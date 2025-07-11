#!/bin/bash

echo "🚀 FinPro Modern - Starting Development Environment"
echo "=================================================="
echo ""

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo "❌ Docker is not running. Please start Docker Desktop and try again."
    exit 1
fi

echo "🧹 Cleaning up any existing containers..."
docker-compose down --remove-orphans > /dev/null 2>&1

echo "🐳 Starting services (this may take a few minutes on first run)..."
echo ""

# Start services
docker-compose up -d

# Wait for services to be ready
echo ""
echo "⏳ Waiting for services to be ready..."
sleep 10

# Check if services are running
if docker-compose ps | grep -q "Up"; then
    
    echo ""
    echo "🎉 FinPro Modern is now running!"
    echo "================================"
    echo ""
    echo "🌐 Frontend:       http://localhost:3002"
    echo "📚 API Docs:       http://localhost:8002/docs"
    echo "🗄️  Database:      localhost:5433 (user: finpro, db: finpro_modern)"
    echo ""
    echo "Sample data includes:"
    echo "• John Smith (Software Engineer) - $182,000 annual income"
    echo "• Sarah Johnson (Teacher) - $65,000 annual income"
    echo "• Multiple income streams and expense categories"
    echo "• Real retirement planning scenarios"
    echo ""
    echo "💡 Useful commands:"
    echo "   View logs:     docker-compose logs -f [service-name]"
    echo "   Stop services: docker-compose down"
    echo "   Restart:       ./start.sh"
    echo ""
    echo "🎯 Ready to test your modernized FinPro system!"
    
    # Try to open the browser
    if command -v open &> /dev/null; then
        echo ""
        echo "🌐 Opening frontend in browser..."
        sleep 2
        open http://localhost:3002
    fi
    
else
    echo ""
    echo "❌ Some services failed to start properly."
    echo "💡 Check the logs with: docker-compose logs"
    echo "💡 Or try running: docker-compose down && ./start.sh"
fi