#!/bin/bash

echo "=== Git Repository Status Verification ==="
echo

echo "1. Current branch:"
git branch --show-current
echo

echo "2. Git status:"
git status --porcelain
if [ $? -eq 0 ]; then
    echo "✓ Working tree is clean"
else
    echo "✗ Working tree has changes"
fi
echo

echo "3. Remote repositories:"
git remote -v
echo

echo "4. Last commit:"
git log --oneline -1
echo

echo "5. Branch tracking:"
git branch -vv
echo

echo "=== Verification Complete ==="