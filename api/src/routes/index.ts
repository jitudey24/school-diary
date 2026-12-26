import { Router } from "express";
import { usersRouter } from "../modules/users/users.routes.js";
import { studentsRouter } from "../modules/students/students.routes.js";
import { classesRouter } from "../modules/classes/classes.routes.js";
import { teachersRouter } from "../modules/teachers/teachers.routes.js";
import { parentRequestsRouter } from "../modules/parent-requests/parent-requests.routes.js";

export const apiRouter: Router = Router();

apiRouter.use(parentRequestsRouter);
apiRouter.use(usersRouter);
apiRouter.use(studentsRouter);
apiRouter.use(classesRouter);
apiRouter.use(teachersRouter);
