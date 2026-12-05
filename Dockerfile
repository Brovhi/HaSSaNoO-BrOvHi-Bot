# Pair-code / QR website for HaSSaN BrOvHi MD on a free Hugging Face Space.
# It downloads the bot's code from GitHub and runs only the website (pair/server.js).
FROM node:20-slim

RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Hugging Face runs containers as user 1000, which is the built-in "node" user.
USER node
RUN mkdir -p /home/node/app
WORKDIR /home/node/app

RUN git clone --depth 1 https://github.com/Brovhi/HaSSaNoO-BrOvHi-Bot.git . \
    && npm install --omit=dev

ENV PORT=7860
EXPOSE 7860
CMD ["node", "pair/server.js"]
