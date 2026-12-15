import { InOutLink } from '@/features/auth/in-out-link';
import { PersonalLink } from '@/features/lk/personal-link';
import { AddMenu, MainMenu } from '@/features/menu/sidebar';
import { useBreakpoint } from '@/shared/hooks';
import { $setting } from '@/shared/setting';
import { Title } from '@/shared/ui';
import {
	ActionIcon,
	AppShell,
	Box,
	Burger,
	Button,
	Container,
	Divider,
	Group,
	ScrollArea,
} from '@mantine/core';
import { useEffect, useMemo } from 'react';
import { TbArrowBarLeft, TbArrowBarRight, TbArrowLeft } from 'react-icons/tb';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ThemeBtn } from './components/theme-btn';
import { useStoreTemplate } from '@/shared/stores/template';
import { Template } from './store';

export function MainLayout() {
	const navigate = useNavigate();
	const location = useLocation();
	const breakpoint = useBreakpoint('sm');
	const back = useMemo<boolean>(() => {
		return false || window?.history?.state?.idx > 0;
	}, [window?.history?.state?.idx]);
	const [mobileOpened, { toggle: toggleMobile, close: closeMobile }] =
		$setting.useDisclosure('layout.mobile', false);
	const [desktopOpened, { toggle: toggleDesktop }] = $setting.useDisclosure(
		'layout.desktop',
		true,
	);
	const hasFooter = useStoreTemplate((state) => state.templates['footer'] != null);

	useEffect(() => {
		closeMobile();
	}, [location.pathname, location.search, closeMobile]);

	return (
		<AppShell
			layout="alt"
			header={{ height: { base: 60, md: 70, lg: 80 } }}
			footer={hasFooter ? { height: 60 } : { height: 0 }}
			navbar={{
				width: desktopOpened ? 300 : 64,
				breakpoint: 'sm',
				collapsed: {
					mobile: !mobileOpened,
				},
			}}
		>
			<AppShell.Header>
				<Group h="100%" px="md" justify="space-between" wrap="nowrap" gap="xs">
					<Group wrap="nowrap" gap="xs" style={{ flex: 1, minWidth: 0 }}>
						<Burger
							opened={mobileOpened}
							onClick={toggleMobile}
							hiddenFrom="sm"
							size="sm"
							style={{ flexShrink: 0 }}
						/>
						<ActionIcon
							onClick={toggleDesktop}
							visibleFrom="sm"
							variant="default"
							style={{ flexShrink: 0 }}
						>
							{desktopOpened ? <TbArrowBarLeft /> : <TbArrowBarRight />}
						</ActionIcon>
						<Divider orientation="vertical" style={{ flexShrink: 0 }} />
						{back ? (
							<ActionIcon
								variant="subtle"
								aria-label="Назад"
								onClick={() => navigate(-1)}
							>
								<TbArrowLeft />
							</ActionIcon>
						) : null}
						<Title
							order={1}
							size="h3"
							fw={400}
							style={{
								flex: 1,
								minWidth: 0,
								overflow: 'hidden',
								textOverflow: 'ellipsis',
								whiteSpace: 'nowrap',
							}}
						>
							<Template.Slot name="title" />
						</Title>
						<Template.Slot name="header" />
					</Group>
					<Group wrap="nowrap" gap="xs" style={{ flexShrink: 0 }}>
						<AddMenu />
						<PersonalLink />
						<InOutLink />
						<ThemeBtn />
					</Group>
				</Group>
			</AppShell.Header>
			<AppShell.Navbar>
				<AppShell.Section p="xs">
					<Burger
						opened={mobileOpened}
						onClick={toggleMobile}
						hiddenFrom="sm"
						size="sm"
					/>
				</AppShell.Section>
				<AppShell.Section grow my="xs" component={ScrollArea} px="xs">
					<MainMenu
						mini={!breakpoint && !desktopOpened}
						onNavigate={closeMobile}
					/>
				</AppShell.Section>
				<AppShell.Section p="xs"></AppShell.Section>
			</AppShell.Navbar>			<AppShell.Main>
				<ScrollArea
					h={`calc(100vh - var(--app-shell-header-height, 0px) - var(--app-shell-footer-height, 0px))`}
				>
					<Container size="xl" p="md">
						<Outlet />
					</Container>
				</ScrollArea>
			</AppShell.Main>
			{breakpoint ? (
				<Group
					justify="space-around"
					hiddenFrom="sm"
					style={{
						position: 'fixed',
						left: 0,
						right: 0,
						bottom: hasFooter ? 60 : 0,
						zIndex: 5,
						background: 'var(--mantine-color-body)',
						borderTop: '1px solid var(--mantine-color-default-border)',
						paddingBottom: 'env(safe-area-inset-bottom)',
					}}
					py={6}
				>
					<Button component={Link} to="/" variant="subtle" size="compact-sm">Обзор</Button>
					<Button component={Link} to="/journal" variant="subtle" size="compact-sm">Журнал</Button>
					<Button component={Link} to="/operation/new?type=expense" size="compact-sm">＋</Button>
					<Button component={Link} to="/budget" variant="subtle" size="compact-sm">Бюджет</Button>
					<Button component={Link} to="/settings" variant="subtle" size="compact-sm">Ещё</Button>
				</Group>
			) : null}
			{hasFooter ? <AppShell.Footer
				px="md"
				style={{ borderTop: '1px solid var(--mantine-color-default-border)' }}
			>
				<Box
					h="100%"
					style={{
						display: 'grid',
						gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)',
						alignItems: 'center',
						gap: 'var(--mantine-spacing-sm)',
					}}
				>
					<Box style={{ justifySelf: 'start', minWidth: 0 }}>
						<Template.Slot name="footer">
							<span />
						</Template.Slot>
					</Box>
					<Box style={{ justifySelf: 'center', minWidth: 0 }}>
						<Template.Slot name="footer-center" />
					</Box>
					<Box style={{ justifySelf: 'end' }} />
				</Box>
			</AppShell.Footer> : null}
		</AppShell>
	);
}
