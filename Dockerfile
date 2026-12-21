# Everything needed to compile the grammar, run the CLI and check the examples.
#
#   docker build -t simple-training-grammar .
#   docker run --rm simple-training-grammar                      # runs the test suite
#   docker run --rm simple-training-grammar parse "10km 50' 145bpm"
#   docker run --rm -v "$PWD/src:/app/src" -v "$PWD/dist:/app/dist" simple-training-grammar build
#
# See README.md for more.
FROM node:22-alpine

WORKDIR /app

# PEG.js CLI on PATH (for ad-hoc `pegjs ...` commands), same version as package.json.
RUN npm install --global pegjs@0.10.0

# Local dependencies first, so editing the grammar doesn't invalidate this layer.
COPY package.json package-lock.json ./
RUN npm ci

COPY . .

COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["test"]
