FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN mkdir -p uploads && chmod -R 777 /app
ENV PORT=7860
EXPOSE 7860
CMD ["npm", "start"]
