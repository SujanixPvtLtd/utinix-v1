import { Link, useLocation } from "react-router";
import MuiBreadcrumbs from "@mui/material/Breadcrumbs";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import { Icon } from "@iconify/react";
import { sitemapForPathname } from "routes/sitemap";

const label = (segment: string): string =>
  segment
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

const Breadcrumbs = (): React.ReactElement => {
  const { pathname } = useLocation();
  const section = sitemapForPathname(pathname);

  const parts = pathname.split("/").filter(Boolean);
  // show up to 3 crumbs; shorten long ids
  const crumbs = parts.map((segment, i) => {
    const target = "/" + parts.slice(0, i + 1).join("/");
    const isLast = i === parts.length - 1;
    const text =
      /^[0-9a-f]{6,}$/i.test(segment) || segment.length > 24
        ? segment.slice(0, 8) + "…"
        : label(segment);
    return { target, isLast, text, segment };
  });

  if (crumbs.length === 0) {
    return (
      <Typography variant="body2" fontWeight={600} color="text.primary">
        {section?.name ?? "Home"}
      </Typography>
    );
  }

  return (
    <MuiBreadcrumbs
      separator={<Icon icon="material-symbols:chevron-right-rounded" width={14} />}
      aria-label="Breadcrumb"
      sx={{ fontSize: 14, "& .MuiBreadcrumbs-ol": { flexWrap: "nowrap" } }}
    >
      <Box
        component={Link}
        to="/"
        sx={{
          color: "text.secondary",
          textDecoration: "none",
          whiteSpace: "nowrap",
          "&:hover": { color: "text.primary" },
        }}
      >
        Home
      </Box>
      {crumbs.map((c) =>
        c.isLast ? (
          <Typography
            key={c.target}
            component="span"
            variant="body2"
            fontWeight={600}
            color="text.primary"
            sx={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 240 }}
          >
            {c.text}
          </Typography>
        ) : (
          <Box
            key={c.target}
            component={Link}
            to={c.target}
            sx={{
              color: "text.secondary",
              textDecoration: "none",
              whiteSpace: "nowrap",
              "&:hover": { color: "text.primary" },
            }}
          >
            {c.text}
          </Box>
        ),
      )}
    </MuiBreadcrumbs>
  );
};

export default Breadcrumbs;
