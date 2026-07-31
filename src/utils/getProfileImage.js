import { IMAGE_BASE_URL } from "../config";

export const getProfileImage = (profile) => {
  if (!profile) {
    return require("../assets/image/avatar.png");
  }

  if (profile.startsWith("http")) {
    return { uri: profile };
  }

  return { uri: `${IMAGE_BASE_URL}/${profile}` };
};
