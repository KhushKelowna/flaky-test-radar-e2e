# Runs the suite in the same image CI uses. Keep the tag in step with @playwright/test in package.json.
#   docker build -t radar-e2e .
#   docker run --rm radar-e2e                                    # smoke tests against the live app
#   docker run --rm -e BASE_URL=http://host.docker.internal:3000 radar-e2e npx playwright test
FROM mcr.microsoft.com/playwright:v1.66.0-noble

WORKDIR /e2e
COPY package.json package-lock.json ./
RUN npm ci
COPY . .

ENV CI=true
CMD ["npx", "playwright", "test", "--grep", "@smoke"]
