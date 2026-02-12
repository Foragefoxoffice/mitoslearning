# Base URL Configuration Guide

## Overview
A centralized configuration system has been added to manage API base URLs and environment settings.

## Configuration File
**Location**: `src/config.js`

### Features
- ✅ Environment-based URL management (development/production)
- ✅ Easy switching between environments
- ✅ Centralized configuration for all API calls
- ✅ Image base URL management
- ✅ Feature flags support

## How to Use

### Switching Environments

Edit `src/config.js` and change the `ENVIRONMENT` constant:

```javascript
// For Development (local testing)
const ENVIRONMENT = 'development';

// For Production (live app)
const ENVIRONMENT = 'production';
```

### Environment URLs

**Development**:
- API Base URL: `https://mitoslearning.in/api`
- Image Base URL: `https://mitoslearning.in`

**Production**:
- API Base URL: `https://mitoslearning.in/api`
- Image Base URL: `https://mitoslearning.in`

### Importing Configuration

In your files, import the configuration:

```javascript
import { API_BASE_URL, IMAGE_BASE_URL } from '../config';

// Use in your code
const imageUrl = `${IMAGE_BASE_URL}/path/to/image.jpg`;
```

## Files Updated

The following files have been updated to use the centralized configuration:

1. **`src/utils/api.js`** - Main API configuration
2. **`src/components/BannerCarousel.jsx`** - Banner images
3. **`src/screens/UserSettingsScreen.jsx`** - Profile images
4. **`src/navigation/AppHeader.jsx`** - Header profile images

## Remaining Hardcoded URLs

The following files still contain hardcoded URLs and should be updated when needed:

- `src/screens/NewsListScreen.jsx`
- `src/screens/NewsDetailScreen.jsx`
- `src/screens/FavoriteQuestionsScreen.jsx`
- `src/screens/SubscriptionScreen.jsx` (Terms & Privacy links)
- `src/screens/StudyMaterialsScreen.jsx`
- `src/screens/FreeMaterialsListScreen.jsx`
- `src/components/fulltest/TestQuestion.jsx`
- `src/screens/PracticeScreen.jsx`

## Best Practices

### 1. Always Use Config
```javascript
// ❌ Bad - Hardcoded URL
const url = 'https://mitoslearning.in/api/endpoint';

// ✅ Good - Use config
import { API_BASE_URL } from '../config';
const url = `${API_BASE_URL}/endpoint`;
```

### 2. Environment-Specific Settings
```javascript
import config from '../config';

if (config.ENVIRONMENT === 'development') {
  console.log('Running in development mode');
}
```

### 3. Feature Flags
```javascript
import config from '../config';

if (config.FEATURES.ENABLE_ANALYTICS) {
  // Initialize analytics
}
```

## Configuration Options

### Available Exports

```javascript
import {
  API_BASE_URL,        // Current API base URL
  IMAGE_BASE_URL,      // Current image base URL
  CURRENT_ENVIRONMENT, // Current environment name
} from '../config';

// Or import default config object
import config from '../config';
console.log(config.API_BASE_URL);
console.log(config.ENVIRONMENT);
console.log(config.FEATURES.ENABLE_ANALYTICS);
```

### Adding New Environments

To add a new environment (e.g., staging):

```javascript
const API_URLS = {
  development: {
    baseURL: 'https://mitoslearning.in/api',
    imageBaseURL: 'https://mitoslearning.in',
  },
  staging: {
    baseURL: 'https://staging.mitoslearning.in/api',
    imageBaseURL: 'https://staging.mitoslearning.in',
  },
  production: {
    baseURL: 'https://mitoslearning.in/api',
    imageBaseURL: 'https://mitoslearning.in',
  },
};

// Then set
const ENVIRONMENT = 'staging';
```

## Troubleshooting

### Issue: API calls not working after changing environment

**Solution**: 
1. Stop the app completely
2. Clear Metro bundler cache: `npm start -- --reset-cache`
3. Rebuild the app

### Issue: Images not loading

**Solution**:
1. Check that `IMAGE_BASE_URL` is correctly imported
2. Verify the image path doesn't have double slashes
3. Ensure the environment is set correctly

### Issue: Need different URL for specific device

**Solution**:
Update the development URL in `config.js` to match your local IP:

```javascript
development: {
  baseURL: 'http://YOUR_LOCAL_IP:5008/api',
  imageBaseURL: 'http://YOUR_LOCAL_IP:5008',
},
```

## Migration Guide

To migrate a file with hardcoded URLs:

1. Import the config:
   ```javascript
   import { IMAGE_BASE_URL } from '../config';
   ```

2. Replace hardcoded URLs:
   ```javascript
   // Before
   const url = 'https://mitoslearning.in/image.jpg';
   
   // After
   const url = `${IMAGE_BASE_URL}/image.jpg`;
   ```

3. Test in both development and production modes

## Production Checklist

Before releasing to production:

- [ ] Set `ENVIRONMENT = 'production'` in `config.js`
- [ ] Verify all API calls work correctly
- [ ] Test image loading
- [ ] Check that no development URLs are hardcoded
- [ ] Test on physical device
- [ ] Clear app cache and test fresh install

## Support

For issues or questions about the configuration:
1. Check this documentation
2. Verify environment settings in `config.js`
3. Check console logs for API errors
4. Ensure backend server is running and accessible
