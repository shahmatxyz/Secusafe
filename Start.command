#!/bin/zsh
set -e
cd "${0:A:h}/frontend"
npm ci
npm run dev
