#!/bin/bash

echo "🔧 Git Repository Setup and Security Verification"
echo "=================================================="

# Check if git is initialized
if [ ! -d ".git" ]; then
    echo "📁 Initializing git repository..."
    git init
    echo "✅ Git repository initialized"
else
    echo "✅ Git repository already exists"
fi

# Configure git if not already configured
if [ -z "$(git config --global user.name)" ]; then
    echo "⚙️  Git user not configured globally. Please set:"
    echo "   git config --global user.name 'Your Name'"
    echo "   git config --global user.email 'your.email@example.com'"
fi

# Check if .env is properly ignored
echo ""
echo "🔒 Security Check:"
echo "=================="

# Verify .env is not tracked
if git ls-files --error-unmatch .env >/dev/null 2>&1; then
    echo "❌ WARNING: .env file is tracked by git!"
    echo "   Run: git rm --cached .env"
    echo "   Then commit the change to remove it from tracking"
else
    echo "✅ .env file is properly ignored"
fi

# Check if .env exists
if [ -f ".env" ]; then
    echo "✅ .env file exists"
    
    # Check for placeholder passwords
    if grep -q "CHANGE_THIS" .env; then
        echo "⚠️  WARNING: .env contains placeholder passwords"
        echo "   Please update with actual secure passwords"
    else
        echo "✅ .env appears to have custom passwords"
    fi
    
    # Check for API keys
    if grep -q "your_.*_key_here" .env; then
        echo "⚠️  WARNING: .env contains placeholder API keys"
        echo "   Please update with your actual API keys"
    else
        echo "✅ .env appears to have real API keys"
    fi
else
    echo "⚠️  .env file not found. Copy from .env.example and configure"
fi

# Check git status
echo ""
echo "📊 Git Status:"
echo "=============="
git status --porcelain | head -10

# Show untracked sensitive files
echo ""
echo "🔍 Checking for sensitive files that should be ignored:"
echo "======================================================="

sensitive_patterns=("*.key" "*.pem" "*.p12" "*secret*" "*password*" "*credential*")
found_sensitive=false

for pattern in "${sensitive_patterns[@]}"; do
    if find . -name "$pattern" -not -path "./.git/*" -not -path "./node_modules/*" | grep -q .; then
        echo "⚠️  Found sensitive files matching $pattern:"
        find . -name "$pattern" -not -path "./.git/*" -not -path "./node_modules/*"
        found_sensitive=true
    fi
done

if [ "$found_sensitive" = false ]; then
    echo "✅ No sensitive files found in working directory"
fi

# Suggest next steps
echo ""
echo "📋 Next Steps:"
echo "=============="
echo "1. Configure your API keys in .env file"
echo "2. Review and update passwords in .env file"
echo "3. Start the application: ./start.sh"
echo "4. Add files to git: git add ."
echo "5. Commit changes: git commit -m 'Your commit message'"

# Check if we have any commits
if git rev-parse --verify HEAD >/dev/null 2>&1; then
    echo ""
    echo "📝 Recent Commits:"
    echo "=================="
    git log --oneline -n 5
else
    echo ""
    echo "📝 No commits yet. Ready for initial commit!"
fi

echo ""
echo "🔒 Security Reminder:"
echo "===================="
echo "- Never commit .env files"
echo "- Use random passwords (min 20 characters)"
echo "- Rotate API keys regularly"
echo "- Review .gitignore before committing sensitive data"