// TODO: proper theme with n100 step variants
export const colors = {
  blue: "#3b82f6",
  skyBlue: "#38bdf8",
  robinsEggBlue: "#7dd3fc",
  red: "#ef4444",
  gold: "#f59e0b",
  white: "#fff",
  offWhite: "#f8fafc",
  ghostGrey: "#e5e7eb",
  lightGrey: "#cbd5e1",
  grey: "#6b7280",
  midnight: "#111827",
  firstLight: "#1f2937",
} as const;

export const theme = {
  colors: {
    textPrimary: colors.midnight,
    textPrimaryMuted: colors.grey,
    textHighlight: colors.lightGrey,
    chartData: [colors.blue, colors.red, colors.gold],
    chartBg: colors.white,
    pageBg: colors.offWhite,
    separator: colors.lightGrey,
    gridlines: colors.ghostGrey,
    sidebarBg: colors.midnight,
    sidebarHeader: colors.skyBlue,
    sidebarLink: colors.robinsEggBlue,
    dropdownBg: colors.firstLight,
    parties: {
      dem: colors.blue,
      rep: colors.red,
      nonCoded: colors.gold,
    },
  },

  sizes: {
    chartTitle: 13,
  },

  settings: {
    gridlinesVisible: false,
  },
} as const;
