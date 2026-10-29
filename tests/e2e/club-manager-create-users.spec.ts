import {test,expect} from '@playwright/test';
test('club manager can open user creation and cannot create across clubs or global roles',async({page})=>{
 await page.goto('/__test__/session?role=CLUB_MANAGER');
 await page.goto('/admin/utilizadores');
 await expect(page.getByRole('heading',{name:'Novo utilizador'})).toBeVisible();
 await expect(page.getByLabel('Perfil de acesso').locator('option')).toHaveCount(6);
 for(const data of [
 {email:'test@example.invalid',name:'Test',role:'COACH',clubId:'foreign-club'},
 {email:'test@example.invalid',name:'Test',role:'SUPER_ADMIN',clubId:'sra-legacy-club'}
 ]) expect([400,403]).toContain((await page.request.post('/api/admin/users',{data})).status());
 const response=await page.request.post('/api/admin/users',{data:{email:'manager-created-'+Date.now()+'@example.invalid',name:'Synthetic new user',role:'COACH',clubId:'sra-legacy-club'}});
 // CI deliberately disables mail: authorization reaches invitation, then rolls back safely.
 expect(response.status()).toBe(503);
 expect((await response.json()).error).toBe('Não foi possível enviar o convite');
});
