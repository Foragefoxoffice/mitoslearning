export const getProfileImage = (profile) => {
  if (!profile) {
    return require("../assets/image/avatar.png");
  }

  if (profile.startsWith("http")) {
    return { uri: profile };
  }

  return { uri: `https://mitoslearning.in/${profile}` };
};
