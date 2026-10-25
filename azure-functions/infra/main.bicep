// PLACEHOLDER: one-resource-group deployment for FloodTrack.
// Resources to declare: Storage account (Blob + function host), Function App
// (Consumption, Python), Azure SQL (free offer, auto-pause), App Insights
// (capped sampling), Static Web App (Free). Add budget alerts at $5/$10/$20/$25.
param location string = resourceGroup().location
param prefix string = 'floodtrack'
