const Project = require("../models/Project");

const idOf = (v) => (v && v._id ? v._id.toString() : v ? v.toString() : null);

/**
 * Returns the user's role on a project:
 * "admin" | "engineer" | "employer" | "contractor" | null
 */
const projectRoleOf = (project, user) => {
  if (!project || !user) return null;
  if (user.role === "admin") return "admin";
  if (idOf(project.engineer) === user._id.toString()) return "engineer";
  const member = (project.members || []).find(
    (m) => idOf(m.user) === user._id.toString()
  );
  return member ? member.role : null;
};

/**
 * Loads a project and checks that the user can access it.
 * Throws 404 / 403 errors that the errorHandler understands.
 * Pass allowedRoles to restrict (e.g. ["engineer", "admin"]).
 */
const loadProject = async (projectId, req, res, allowedRoles = null) => {
  const project = await Project.findById(projectId)
    .populate("engineer", "name email role organization")
    .populate("members.user", "name email role organization");

  if (!project) {
    res.status(404);
    throw new Error("Project not found");
  }

  const role = projectRoleOf(project, req.user);
  if (!role) {
    res.status(403);
    throw new Error("You are not a member of this project");
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    res.status(403);
    throw new Error(`Only ${allowedRoles.join(" / ")} can do this`);
  }

  return { project, role };
};

/** Mongo filter for all projects a user can see */
const projectFilterFor = (user) =>
  user.role === "admin"
    ? {}
    : { $or: [{ engineer: user._id }, { "members.user": user._id }] };

module.exports = { loadProject, projectRoleOf, projectFilterFor, idOf };
