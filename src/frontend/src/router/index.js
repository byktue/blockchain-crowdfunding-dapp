import { createRouter, createWebHashHistory } from 'vue-router'
import ProjectListView from '../views/ProjectListView.vue'
import CreateProjectView from '../views/CreateProjectView.vue'
import ProjectDetailView from '../views/ProjectDetailView.vue'

function parseProjectId(value) {
  const id = Number(value)
  return Number.isInteger(id) && id > 0 ? id : null
}

const routes = [
  { path: '/', name: 'list', component: ProjectListView },
  { path: '/create', name: 'create', component: CreateProjectView },
  {
    path: '/project/:id',
    name: 'detail',
    component: ProjectDetailView,
    props: (route) => ({ id: parseProjectId(route.params.id) }),
  },
]

export const router = createRouter({
  history: createWebHashHistory(),
  routes,
})
