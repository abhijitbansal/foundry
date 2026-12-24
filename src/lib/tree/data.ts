// data.ts — build-time loader: the weekly files as tree data.
import { getAllWeeksDesc } from '../weekly';
import { toTreeData, type TreeData } from './model';

export const loadTreeData = (): TreeData => toTreeData(getAllWeeksDesc());
