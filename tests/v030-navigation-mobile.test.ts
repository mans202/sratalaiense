import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const nav=readFileSync('app/global-navigation.tsx','utf8');
const active=readFileSync('app/components/active-nav-link.tsx','utf8');
const css=readFileSync('app/design-system.css','utf8');
test('navigation keeps role-specific access and adds current-page indication',()=>{
 assert.match(nav,/ActiveNavLink/);
 for(const role of ['ADMIN','COORDINATOR','ADMINISTRATIVE','COACH','GUARDIAN']) assert.ok(nav.includes(role));
 assert.match(active,/aria-current=\{active \? 'page'/);
 assert.match(active,/normalize\(pathname\) === normalize\(href\)/);
});
test('training navigation is labelled Calendário desportivo while retaining the existing route',()=>{
 assert.ok(nav.includes('{ href: "/treinos", icon: "trainings", label: "Calendário desportivo" }'));
 assert.ok(!nav.includes('{ href: "/treinos", icon: "trainings", label: "Treinos" }'));
});
test('mobile layout constrains content without hiding interactive controls',()=>{
 assert.match(css,/sidebar-link\[aria-current="page"\]/);
 assert.match(css,/max-width:375px/);
 assert.match(css,/overflow-x:auto/);
 assert.doesNotMatch(css,/\.app-main :is\(table,pre\) \{display:block/);
 assert.match(css,/min-width:0/);
});
