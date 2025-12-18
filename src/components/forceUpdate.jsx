import InAppUpdates from "react-native-in-app-updates";
import { Platform } from "react-native";

export const checkForceUpdate = async () => {
    if (Platform.OS !== "android") return;

    try {
        const inAppUpdates = new InAppUpdates(false); // false = not debug
        const result = await inAppUpdates.checkNeedsUpdate();

        /*
          result.shouldUpdate === true
          result.other = { updatePriority, versionCode, stalenessDays }
        */

        if (result.shouldUpdate) {
            await inAppUpdates.startUpdate({
                updateType: InAppUpdates.UPDATE_TYPE.IMMEDIATE,
            });
        }
    } catch (err) {
        console.log("Update check failed", err);
    }
};
