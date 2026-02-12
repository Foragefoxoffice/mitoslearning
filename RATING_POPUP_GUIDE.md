# Google Play Store Rating Popup - Implementation Guide

## Overview
A beautiful, animated rating popup has been added to your Mitos Learning app. The popup encourages users to rate your app on the Google Play Store.

## Features
✅ **Automatic Triggering**: Shows after 5 app opens  
✅ **Beautiful UI**: Modern design with animations and star icons  
✅ **Smart Tracking**: Uses AsyncStorage to remember user choices  
✅ **Multiple Options**: Rate Now, Maybe Later, or No Thanks  
✅ **Persistent Storage**: Remembers if user already rated or declined  

## Files Created/Modified

### New Files
1. **`src/components/RatingPopup.jsx`** - Main rating popup component
2. **`src/utils/ratingUtils.js`** - Utility functions for managing rating state

### Modified Files
1. **`App.jsx`** - Added RatingPopup component to app root
2. **`package.json`** - Added `react-native-rate` dependency

## How It Works

### Automatic Display Logic
The popup will automatically show when:
- User has opened the app **5 times** or more
- User has **NOT** previously rated or clicked "No Thanks"
- 2 seconds after app launch (to avoid overwhelming on startup)

### User Actions

#### 1. **Rate on Play Store** (Primary Button)
- Opens Google Play Store app page
- Marks popup as shown (won't appear again)
- User can rate directly in Play Store

#### 2. **Maybe Later** (Secondary Button)
- Closes popup
- Resets app open counter to 0
- Will show again after 5 more app opens

#### 3. **No Thanks** (Text Button)
- Closes popup permanently
- Marks popup as shown
- Won't appear again

## Configuration

### Update Package Name (Already Done)
The package name is already set to `com.mitoslearning` in the RatingPopup component.

### Customization Options

You can customize the popup by editing `src/components/RatingPopup.jsx`:

```javascript
// Change when popup appears (line 47)
if (!ratingShown && currentCount >= 5) {  // Change 5 to any number

// Change delay before showing (line 49)
setTimeout(() => {
  setVisible(true);
}, 2000);  // Change 2000ms (2 seconds) to any delay
```

## Testing the Popup

### Method 1: Using Utility Functions
Add this to any screen (e.g., Settings screen):

```javascript
import { forceShowRatingPopup, resetRatingPopup } from '../utils/ratingUtils';

// In your component
<TouchableOpacity onPress={forceShowRatingPopup}>
  <Text>Test Rating Popup</Text>
</TouchableOpacity>
```

### Method 2: Manual AsyncStorage Reset
Use React Native Debugger or Flipper to clear AsyncStorage:
- Delete `ratingPopupShown` key
- Set `appOpenCount` to 5 or higher

### Method 3: Restart App 5 Times
Simply close and reopen the app 5 times to trigger it naturally.

## Utility Functions

Located in `src/utils/ratingUtils.js`:

```javascript
import { 
  resetRatingPopup,      // Reset all rating state
  forceShowRatingPopup,  // Force show on next restart
  hasRatingBeenShown,    // Check if already shown
  getAppOpenCount,       // Get current open count
  markRatingAsShown      // Manually mark as shown
} from '../utils/ratingUtils';
```

## Styling

The popup uses your app's theme constants from `src/constants/theme`:
- `COLORS` - For consistent color scheme
- `FONTS` - For typography
- `SPACING` - For padding/margins
- `SHADOWS` - For depth effects
- `LAYOUT` - For border radius

## AsyncStorage Keys

The component uses these AsyncStorage keys:
- `ratingPopupShown` - Boolean string ('true'/'false')
- `appOpenCount` - Number string (e.g., '0', '5', '10')

## Best Practices

### When to Show
✅ After user completes a test successfully  
✅ After user achieves a milestone  
✅ After positive app interactions  
❌ Right after app install  
❌ After user encounters an error  
❌ During critical user flows  

### Customizing Trigger Points
You can add custom triggers in specific screens:

```javascript
import { forceShowRatingPopup } from '../utils/ratingUtils';

// After user completes a test with good score
if (score > 80) {
  await forceShowRatingPopup();
  // Restart app or manually show popup
}
```

## Troubleshooting

### Popup Not Showing
1. Check AsyncStorage values:
   ```javascript
   import AsyncStorage from '@react-native-async-storage/async-storage';
   
   const shown = await AsyncStorage.getItem('ratingPopupShown');
   const count = await AsyncStorage.getItem('appOpenCount');
   console.log('Shown:', shown, 'Count:', count);
   ```

2. Use `resetRatingPopup()` to clear state

3. Check console logs for errors

### Play Store Not Opening
1. Verify package name is correct: `com.mitoslearning`
2. Ensure app is published on Play Store
3. Check device has Play Store app installed

### Styling Issues
1. Verify theme constants are properly imported
2. Check for conflicting styles
3. Test on different screen sizes

## Future Enhancements

Consider adding:
- **In-app rating**: Use Google Play In-App Review API
- **Custom triggers**: Show after specific achievements
- **A/B testing**: Test different messages
- **Analytics**: Track rating popup interactions
- **Localization**: Support multiple languages

## Support

For issues or questions:
1. Check console logs for errors
2. Verify AsyncStorage values
3. Test on physical device (not just emulator)
4. Ensure Play Store app is installed

## Package Information

**react-native-rate**: v1.2.12
- Handles opening app store pages
- Cross-platform support (iOS & Android)
- Fallback URLs for web browsers
- Documentation: https://github.com/KjellConnelly/react-native-rate
